import asyncio, websockets, json, struct, base64, math, os

API_KEY = os.environ.get('GEMINI_API_KEY')
if not API_KEY:
    raise RuntimeError('Set GEMINI_API_KEY in your environment before running this test.')
WS_URL = f'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key={API_KEY}'

def make_speech(dur_ms=2000, rate=16000):
    n = int(rate * dur_ms / 1000)
    samples = [int(20000*(math.sin(2*math.pi*300*i/rate)+0.3*math.sin(2*math.pi*900*i/rate))) for i in range(n)]
    raw = struct.pack('<'+'h'*n, *samples)
    return base64.b64encode(raw).decode()

async def test():
    async with websockets.connect(WS_URL) as ws:
        await ws.send(json.dumps({'setup': {
            'model': 'models/gemini-2.5-flash-native-audio-latest',
            'generationConfig': {'responseModalities': ['AUDIO'],
                'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': 'Aoede'}}}},
        }}))
        r = await asyncio.wait_for(ws.recv(), 5)
        print('Setup:', r.strip().decode() if isinstance(r, bytes) else r.strip())

        # Generate raw PCM chunks and encode each independently
        n = int(16000 * 2.0)
        samples = [int(20000*(math.sin(2*math.pi*300*i/16000)+0.3*math.sin(2*math.pi*900*i/16000))) for i in range(n)]
        raw_pcm = struct.pack('<'+'h'*n, *samples)
        chunk_bytes = 3200  # 100ms chunks
        for i in range(0, len(raw_pcm), chunk_bytes):
            chunk = raw_pcm[i:i+chunk_bytes]
            b64 = base64.b64encode(chunk).decode()
            await ws.send(json.dumps({'realtimeInput': {'audio': {'data': b64, 'mimeType': 'audio/pcm;rate=16000'}}}))
            await asyncio.sleep(0.05)
        print('Audio sent')

        got_audio = 0
        for i in range(40):
            try:
                msg = await asyncio.wait_for(ws.recv(), 5)
                d = json.loads(msg)
                sc = d.get('serverContent', {})
                parts = sc.get('modelTurn', {}).get('parts', [])
                for p in parts:
                    if p.get('inlineData'):
                        got_audio += 1
                        if got_audio == 1:
                            print('MSG %d: AUDIO RESPONSE!' % i)
                    elif p.get('thought'):
                        print('MSG %d: thinking' % i)
                    elif p.get('text'):
                        print('MSG %d: text=%s' % (i, str(p['text'])[:60]))
                it = sc.get('inputTranscription')
                ot = sc.get('outputTranscription')
                if it: print('MSG %d: userTranscript=%s' % (i, it))
                if ot: print('MSG %d: botTranscript=%s' % (i, ot))
                if sc.get('turnComplete'):
                    print('MSG %d: turnComplete. audio_chunks=%d' % (i, got_audio))
                    break
                if sc.get('generationComplete'):
                    print('MSG %d: generationComplete' % i)
            except asyncio.TimeoutError:
                print('Timeout at msg %d' % i)
                break

asyncio.run(test())
