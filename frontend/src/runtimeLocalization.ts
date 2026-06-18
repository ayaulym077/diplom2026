import i18n from './i18n'

type Lang = 'ru' | 'kk' | 'en' | 'tr'
type TranslationSet = Record<Lang, string>

const LANGS: Lang[] = ['ru', 'kk', 'en', 'tr']
const ATTRIBUTE_NAMES = ['placeholder', 'title', 'aria-label', 'alt']
const VALUE_INPUT_TYPES = new Set(['button', 'submit', 'reset'])
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'KBD', 'SAMP'])

const CP1251_CHARS =
  '\u0402\u0403\u201A\u0453\u201E\u2026\u2020\u2021\u20AC\u2030\u0409\u2039\u040A\u040C\u040B\u040F' +
  '\u0452\u2018\u2019\u201C\u201D\u2022\u2013\u2014\uFFFD\u2122\u0459\u203A\u045A\u045C\u045B\u045F' +
  '\u00A0\u040E\u045E\u0408\u00A4\u0490\u00A6\u00A7\u0401\u00A9\u0404\u00AB\u00AC\u00AD\u00AE\u0407' +
  '\u00B0\u00B1\u0406\u0456\u0491\u00B5\u00B6\u00B7\u0451\u2116\u0454\u00BB\u0458\u0405\u0455\u0457' +
  '\u0410\u0411\u0412\u0413\u0414\u0415\u0416\u0417\u0418\u0419\u041A\u041B\u041C\u041D\u041E\u041F' +
  '\u0420\u0421\u0422\u0423\u0424\u0425\u0426\u0427\u0428\u0429\u042A\u042B\u042C\u042D\u042E\u042F' +
  '\u0430\u0431\u0432\u0433\u0434\u0435\u0436\u0437\u0438\u0439\u043A\u043B\u043C\u043D\u043E\u043F' +
  '\u0440\u0441\u0442\u0443\u0444\u0445\u0446\u0447\u0448\u0449\u044A\u044B\u044C\u044D\u044E\u044F'

const cp1251ReverseMap = new Map<string, number>()
Array.from(CP1251_CHARS).forEach((char, index) => {
  if (char !== '\uFFFD') cp1251ReverseMap.set(char, index + 128)
})

const utf8Decoder = new TextDecoder('utf-8', { fatal: false })

const entry = (ru: string, kk: string, en: string, tr: string): TranslationSet => ({ ru, kk, en, tr })

const EXACT_TEXTS: Record<string, TranslationSet> = {
  // Clean visible copy used by the current UI
  'Аккаунты создаёт администратор. Для входа используйте ИИН или корпоративный email.': entry('Аккаунты создаёт администратор. Для входа используйте ИИН или корпоративный email.', 'Аккаунттарды әкімші жасайды. Кіру үшін ЖСН немесе корпоративтік email қолданыңыз.', 'Accounts are created by an administrator. Use IIN or corporate email to sign in.', 'Hesapları yönetici oluşturur. Giriş için IIN veya kurumsal e-posta kullanın.'),
  'Основание плана': entry('Основание плана', 'Жоспар негізі', 'Plan basis', 'Plan temeli'),
  'скрыто': entry('скрыто', 'жасырылған', 'hidden', 'gizli'),
  'слабых': entry('слабых', 'әлсіз', 'weak', 'zayıf'),
  'Спринт подтягивания': entry('Спринт подтягивания', 'Үлгерімді көтеру спринті', 'Catch-up sprint', 'Toparlanma sprinti'),
  'EduAI выбирает ближайшие шаги из вашего плана и превращает их в короткую работу на сегодня.': entry('EduAI выбирает ближайшие шаги из вашего плана и превращает их в короткую работу на сегодня.', 'EduAI жоспарыңыздағы ең жақын қадамдарды таңдап, оларды бүгінгі қысқа жұмысқа айналдырады.', 'EduAI selects the nearest steps from your plan and turns them into short work for today.', 'EduAI planınızdaki en yakın adımları seçip bugünkü kısa çalışmaya dönüştürür.'),
  'Следующее действие': entry('Следующее действие', 'Келесі әрекет', 'Next action', 'Sonraki işlem'),
  'Почему это помогает': entry('Почему это помогает', 'Бұл неге көмектеседі', 'Why this helps', 'Bu neden yardımcı olur'),
  'Система не просто показывает курс: она ведет слабую тему через короткий урок, практику, проверку и повтор.': entry('Система не просто показывает курс: она ведет слабую тему через короткий урок, практику, проверку и повтор.', 'Жүйе тек курс көрсетпейді: әлсіз тақырыпты қысқа сабақ, практика, тексеру және қайталау арқылы жүргізеді.', 'The system does not just show a course: it guides a weak topic through a short lesson, practice, check, and review.', 'Sistem sadece kurs göstermez: zayıf konuyu kısa ders, pratik, kontrol ve tekrar üzerinden ilerletir.'),
  'Фокус появится после генерации шагов по темам.': entry('Фокус появится после генерации шагов по темам.', 'Тақырыптар бойынша қадамдар жасалғаннан кейін фокус пайда болады.', 'Focus appears after topic steps are generated.', 'Odak, konu adımları oluşturulduktan sonra görünür.'),
  'Курс': entry('Курс', 'Курс', 'Course', 'Kurs'),
  'Материал': entry('Материал', 'Материал', 'Material', 'Materyal'),
  'Маршрут восстановления': entry('Маршрут восстановления', 'Үлгерімді қалпына келтіру маршруты', 'Recovery route', 'Toparlanma rotası'),
  'слабая тема → практика → тест → повтор': entry('слабая тема → практика → тест → повтор', 'әлсіз тақырып → практика → тест → қайталау', 'weak topic → practice → test → review', 'zayıf konu → pratik → test → tekrar'),
  'БЛИЖАЙШЕЕ ДЕЙСТВИЕ': entry('БЛИЖАЙШЕЕ ДЕЙСТВИЕ', 'КЕЛЕСІ ҚАДАМ', 'NEXT ACTION', 'SONRAKI ADIM'),
  'Микроурок': entry('Микроурок', 'Микросабақ', 'Micro lesson', 'Mikro ders'),
  'Мини-тест': entry('Мини-тест', 'Шағын тест', 'Mini test', 'Mini test'),
  'Повтор': entry('Повтор', 'Қайталау', 'Review', 'Tekrar'),
  'Контроль': entry('Контроль', 'Бақылау', 'Checkpoint', 'Kontrol'),
  'проверить': entry('проверить', 'тексеру', 'check', 'kontrol et'),
  'закрепить': entry('закрепить', 'бекіту', 'reinforce', 'pekiştir'),
  'не забыть': entry('не забыть', 'ұмытпау', 'do not forget', 'unutma'),
  'поднять балл': entry('поднять балл', 'бағаны көтеру', 'raise the score', 'puanı yükselt'),
  'ПОЧЕМУ ЭТО НОВОЕ': entry('ПОЧЕМУ ЭТО НОВОЕ', 'НЕГЕ БҰЛ ЖАҢА', 'WHY THIS IS NEW', 'BU NEDEN YENI'),
  'План ведёт тему до контрольной точки, а не просто даёт курс.': entry('План ведёт тему до контрольной точки, а не просто даёт курс.', 'Жоспар жай ғана курс ұсынбай, тақырыпты бақылау нүктесіне дейін жеткізеді.', 'The plan takes the topic to a checkpoint, not just a course.', 'Plan yalnızca kurs vermez, konuyu kontrol noktasına taşır.'),
  'Повтор через 3 дня встроен в маршрут, чтобы баға не проседала снова.': entry('Повтор через 3 дня встроен в маршрут, чтобы баға не проседала снова.', 'Баға қайта төмендемеуі үшін 3 күннен кейінгі қайталау маршрутқа енгізілді.', 'A 3-day review is built in so the grade does not drop again.', 'Not tekrar düşmesin diye 3 gün sonra tekrar rotaya eklenmiştir.'),
  'Текущий средний балл': entry('Текущий средний балл', 'Қазіргі орташа балл', 'Current average score', 'Güncel ortalama puan'),
  'Разберите тему': entry('Разберите тему', 'Тақырыпты талдаңыз', 'Review the topic', 'Konuyu inceleyin'),
  'законспектируйте основные определения, правила и типовые ошибки': entry('законспектируйте основные определения, правила и типовые ошибки', 'негізгі анықтамаларды, ережелерді және жиі кездесетін қателерді конспект жасаңыз', 'write down the key definitions, rules, and common mistakes', 'temel tanımları, kuralları ve yaygın hataları not alın'),
  'Профиль пользователя': entry('Профиль пользователя', 'Пайдаланушы профилі', 'User profile', 'Kullanıcı profili'),
  'Последний вход': entry('Последний вход', 'Соңғы кіру', 'Last sign-in', 'Son giriş'),
  'Время обновляется по реальной активности пользователя в EduAI.': entry('Время обновляется по реальной активности пользователя в EduAI.', 'Уақыт EduAI ішіндегі нақты белсенділік бойынша жаңартылады.', 'The time updates from real user activity in EduAI.', 'Zaman EduAI içindeki gerçek kullanıcı etkinliğine göre güncellenir.'),
  'Сводная таблица успеваемости на 15 недель': entry('Сводная таблица успеваемости на 15 недель', '15 аптаға арналған үлгерім кестесі', '15-week performance table', '15 haftalık başarı tablosu'),
  'Тема определяется автоматически': entry('Тема определяется автоматически', 'Тақырып автоматты түрде анықталады', 'Topic is detected automatically', 'Konu otomatik belirlenir'),
  'Выберите студента...': entry('Выберите студента...', 'Студентті таңдаңыз...', 'Choose a student...', 'Öğrenci seçin...'),
  'Выставить оценку': entry('Выставить оценку', 'Баға қою', 'Save grade', 'Not ver'),

  // Auth
  'Вход в систему': entry('Вход в систему', 'Жүйеге кіру', 'Sign in', 'Sisteme giriş'),
  'Установите соединение для продолжения': entry('Установите соединение для продолжения', 'Жалғастыру үшін қосылыңыз', 'Connect to continue', 'Devam etmek için bağlanın'),
  'Номер ИИН': entry('Номер ИИН', 'ЖСН нөмірі', 'IIN number', 'IIN numarası'),
  'Адрес электронной почты': entry('Адрес электронной почты', 'Электрондық пошта мекенжайы', 'Email address', 'E-posta adresi'),
  'Коммуникатор (Телефон)': entry('Коммуникатор (Телефон)', 'Байланыс құралы (телефон)', 'Communicator (phone)', 'İletişim (telefon)'),
  'Телефон': entry('Телефон', 'Телефон', 'Phone', 'Telefon'),
  'Пароль': entry('Пароль', 'Құпия сөз', 'Password', 'Şifre'),
  'Запомнить меня': entry('Запомнить меня', 'Мені есте сақтау', 'Remember me', 'Beni hatırla'),
  'Забыли пароль?': entry('Забыли пароль?', 'Құпия сөзді ұмыттыңыз ба?', 'Forgot password?', 'Şifrenizi mi unuttunuz?'),
  'Войти в систему': entry('Войти в систему', 'Жүйеге кіру', 'Sign in', 'Giriş yap'),
  'ИЛИ': entry('ИЛИ', 'НЕМЕСЕ', 'OR', 'VEYA'),
  'Авторизация Google': entry('Авторизация Google', 'Google арқылы кіру', 'Sign in with Google', 'Google ile giriş'),
  'Нет аккаунта?': entry('Нет аккаунта?', 'Аккаунтыңыз жоқ па?', 'No account?', 'Hesabınız yok mu?'),
  'Зарегистрироваться': entry('Зарегистрироваться', 'Тіркелу', 'Register', 'Kayıt ol'),
  'Добро пожаловать!': entry('Добро пожаловать!', 'Қош келдіңіз!', 'Welcome!', 'Hoş geldiniz!'),
  'Ошибка авторизации': entry('Ошибка авторизации', 'Авторизация қатесі', 'Authorization error', 'Yetkilendirme hatası'),
  'Лицо не распознано': entry('Лицо не распознано', 'Бет танылмады', 'Face was not recognized', 'Yüz tanınmadı'),
  'Биометрический вход': entry('Биометрический вход', 'Биометриялық кіру', 'Biometric sign-in', 'Biyometrik giriş'),
  'Открыть камеру': entry('Открыть камеру', 'Камераны ашу', 'Open camera', 'Kamerayı aç'),

  // Platform identity, greetings, live notifications
  'MKTU им. Ш. Есенова': entry('Международный казахско-турецкий университет имени Ходжи Ахмеда Ясави', 'Қожа Ахмет Ясауи атындағы Халықаралық қазақ-түрік университеті', 'Khoja Akhmet Yassawi International Kazakh-Turkish University', 'Hoca Ahmet Yesevi Uluslararası Türk-Kazak Üniversitesi'),
  'Тренды MKTU': entry('Тренды МКТУ', 'ХҚТУ трендтері', 'Yassawi University trends', 'Yesevi Üniversitesi trendleri'),
  'Тренды МКТУ': entry('Тренды МКТУ', 'ХҚТУ трендтері', 'Yassawi University trends', 'Yesevi Üniversitesi trendleri'),
  'Международный казахско-турецкий университет имени Ходжи Ахмеда Ясави': entry('Международный казахско-турецкий университет имени Ходжи Ахмеда Ясави', 'Қожа Ахмет Ясауи атындағы Халықаралық қазақ-түрік университеті', 'Khoja Akhmet Yassawi International Kazakh-Turkish University', 'Hoca Ahmet Yesevi Uluslararası Türk-Kazak Üniversitesi'),
  'Қожа Ахмет Ясауи атындағы Халықаралық қазақ-түрік университеті': entry('Международный казахско-турецкий университет имени Ходжи Ахмеда Ясави', 'Қожа Ахмет Ясауи атындағы Халықаралық қазақ-түрік университеті', 'Khoja Akhmet Yassawi International Kazakh-Turkish University', 'Hoca Ahmet Yesevi Uluslararası Türk-Kazak Üniversitesi'),
  'Доброй ночи': entry('Доброй ночи', 'Қайырлы түн', 'Good night', 'İyi geceler'),
  'Доброе утро': entry('Доброе утро', 'Қайырлы таң', 'Good morning', 'Günaydın'),
  'Добрый день': entry('Добрый день', 'Қайырлы күн', 'Good afternoon', 'İyi günler'),
  'Добрый вечер': entry('Добрый вечер', 'Қайырлы кеш', 'Good evening', 'İyi akşamlar'),
  'Новая оценка': entry('Новая оценка', 'Жаңа баға', 'New grade', 'Yeni not'),
  'Нужна работа над темой': entry('Нужна работа над темой', 'Тақырыппен жұмыс істеу керек', 'Topic needs work', 'Konu üzerinde çalışmak gerekiyor'),
  'Новое сообщение': entry('Новое сообщение', 'Жаңа хабарлама', 'New message', 'Yeni mesaj'),
  'Сегодня экзамен': entry('Сегодня экзамен', 'Бүгін емтихан', 'Exam today', 'Bugün sınav'),
  'Вы получили': entry('Вы получили', 'Сіз алдыңыз', 'You received', 'Aldınız'),
  'по предмету': entry('по предмету', 'пәні бойынша', 'in subject', 'dersinde'),
  'по теме': entry('по теме', 'тақырыбы бойынша', 'by topic', 'konusunda'),
  'ниже порога': entry('ниже порога', 'шектен төмен', 'below the threshold', 'eşik altında'),

  // Common actions and states
  'Загрузка...': entry('Загрузка...', 'Жүктелуде...', 'Loading...', 'Yükleniyor...'),
  'Загрузка': entry('Загрузка', 'Жүктелуде', 'Loading', 'Yükleniyor'),
  'Нет данных': entry('Нет данных', 'Деректер жоқ', 'No data', 'Veri yok'),
  'Ничего не найдено': entry('Ничего не найдено', 'Ештеңе табылмады', 'Nothing found', 'Hiçbir şey bulunamadı'),
  'Поиск...': entry('Поиск...', 'Іздеу...', 'Search...', 'Ara...'),
  'Подробнее →': entry('Подробнее →', 'Толығырақ →', 'Details →', 'Ayrıntılar →'),
  'Все →': entry('Все →', 'Барлығы →', 'All →', 'Tümü →'),
  'Всё →': entry('Всё →', 'Барлығы →', 'All →', 'Tümü →'),
  'Назад': entry('Назад', 'Артқа', 'Back', 'Geri'),
  'Сохранить': entry('Сохранить', 'Сақтау', 'Save', 'Kaydet'),
  'Отмена': entry('Отмена', 'Бас тарту', 'Cancel', 'İptal'),
  'Удалить': entry('Удалить', 'Жою', 'Delete', 'Sil'),
  'Изменить': entry('Изменить', 'Өзгерту', 'Edit', 'Düzenle'),
  'Создать': entry('Создать', 'Құру', 'Create', 'Oluştur'),
  'Добавить': entry('Добавить', 'Қосу', 'Add', 'Ekle'),
  'Обновить': entry('Обновить', 'Жаңарту', 'Refresh', 'Yenile'),
  'Отправить': entry('Отправить', 'Жіберу', 'Send', 'Gönder'),
  'Очистить данные': entry('Очистить данные', 'Деректерді тазалау', 'Clear data', 'Verileri temizle'),
  'Онлайн': entry('Онлайн', 'Онлайн', 'Online', 'Çevrim içi'),
  'Online': entry('Онлайн', 'Онлайн', 'Online', 'Çevrim içi'),
  'Сгенерировать CV': entry('Сгенерировать CV', 'CV жасау', 'Generate CV', 'CV oluştur'),
  'CV сгенерировано': entry('CV сгенерировано', 'CV жасалды', 'CV generated', 'CV oluşturuldu'),
  'Разрешите всплывающее окно для просмотра CV': entry('Разрешите всплывающее окно для просмотра CV', 'CV қарау үшін қалқымалы терезеге рұқсат беріңіз', 'Allow the pop-up window to view the CV', 'CV görüntülemek için açılır pencereye izin verin'),
  'Реальные данные': entry('Реальные данные', 'Нақты деректер', 'Real data', 'Gerçek veriler'),
  'Жаңарту': entry('Обновить', 'Жаңарту', 'Refresh', 'Yenile'),
  'Требует внимания': entry('Требует внимания', 'Назар аудару қажет', 'Needs attention', 'Dikkat gerekiyor'),
  'Тем проверено': entry('Тем проверено', 'Тақырып тексерілді', 'Topics checked', 'Konu kontrol edildi'),
  'Слабых тем': entry('Слабых тем', 'Әлсіз тақырыптар', 'Weak topics', 'Zayıf konular'),
  'Сильных тем': entry('Сильных тем', 'Күшті тақырыптар', 'Strong topics', 'Güçlü konular'),
  'Сильных сторон': entry('Сильных сторон', 'Күшті жақтар', 'Strengths', 'Güçlü yönler'),
  'Рекомендаций': entry('Рекомендаций', 'Ұсыныстар', 'Recommendations', 'Öneriler'),
  'Зон роста': entry('Зон роста', 'Өсу аймақтары', 'Growth areas', 'Gelişim alanları'),
  'Зоны роста': entry('Зоны роста', 'Өсу аймақтары', 'Growth areas', 'Gelişim alanları'),
  'Анализ по темам силлабуса': entry('Анализ по темам силлабуса', 'Силлабус тақырыптары бойынша талдау', 'Syllabus topic analysis', 'Müfredat konu analizi'),
  'Студентов с трудностями:': entry('Студентов с трудностями:', 'Қиындық көріп жүрген студенттер:', 'Students struggling:', 'Zorlanan öğrenciler:'),
  'Профиль пользователя EduAI. Здесь можно добавить описание, проекты, навыки и документы.': entry('Профиль пользователя EduAI. Здесь можно добавить описание, проекты, навыки и документы.', 'EduAI пайдаланушы профилі. Мұнда сипаттама, жобалар, дағдылар және құжаттар қосуға болады.', 'EduAI user profile. You can add a bio, projects, skills, and documents here.', 'EduAI kullanıcı profili. Buraya açıklama, projeler, beceriler ve belgeler ekleyebilirsiniz.'),
  'Академический профиль и карьерная витрина': entry('Академический профиль и карьерная витрина', 'Академиялық профиль және карьералық витрина', 'Academic profile and career showcase', 'Akademik profil ve kariyer vitrini'),
  'Проекты, сертификаты, навыки, документы и стажировки собраны в одном месте, чтобы показать развитие студента на платформе.': entry('Проекты, сертификаты, навыки, документы и стажировки собраны в одном месте, чтобы показать развитие студента на платформе.', 'Жобалар, сертификаттар, дағдылар, құжаттар және тағылымдамалар студенттің платформадағы дамуын көрсету үшін бір жерде жиналған.', 'Projects, certificates, skills, documents, and internships are collected in one place to show the student journey on the platform.', 'Projeler, sertifikalar, beceriler, belgeler ve stajlar öğrencinin platformdaki gelişimini göstermek için tek yerde toplandı.'),
  'Сообщения': entry('Сообщения', 'Хабарламалар', 'Messages', 'Mesajlar'),
  'Личное сообщение': entry('Личное сообщение', 'Жеке хабарлама', 'Direct message', 'Özel mesaj'),
  'Групповой чат': entry('Групповой чат', 'Топтық чат', 'Group chat', 'Grup sohbeti'),
  'Быстрый доступ': entry('Быстрый доступ', 'Жылдам қолжетімділік', 'Quick access', 'Hızlı erişim'),
  'Открыть сообщения': entry('Открыть сообщения', 'Хабарламаларды ашу', 'Open messages', 'Mesajları aç'),
  'Сообщений пока нет': entry('Сообщений пока нет', 'Әзірге хабарлама жоқ', 'No messages yet', 'Henüz mesaj yok'),
  'Чатов пока нет': entry('Чатов пока нет', 'Әзірге чат жоқ', 'No chats yet', 'Henüz sohbet yok'),

  // Navigation and headers
  'Главная': entry('Главная', 'Басты бет', 'Home', 'Ana sayfa'),
  'Главная панель': entry('Главная панель', 'Басты панель', 'Dashboard', 'Ana panel'),
  'Обзор': entry('Обзор', 'Шолу', 'Overview', 'Genel bakış'),
  'Профиль': entry('Профиль', 'Профиль', 'Profile', 'Profil'),
  'Мой профиль': entry('Мой профиль', 'Менің профилім', 'My profile', 'Profilim'),
  'Настройки': entry('Настройки', 'Баптаулар', 'Settings', 'Ayarlar'),
  'Выйти': entry('Выйти', 'Шығу', 'Log out', 'Çıkış'),
  'Уведомления': entry('Уведомления', 'Хабарламалар', 'Notifications', 'Bildirimler'),
  'Уведомлений пока нет': entry('Уведомлений пока нет', 'Әзірге хабарлама жоқ', 'No notifications yet', 'Henüz bildirim yok'),
  'Отметить все прочитанными': entry('Отметить все прочитанными', 'Барлығын оқылды деп белгілеу', 'Mark all as read', 'Tümünü okundu işaretle'),
  'Поиск по порталу...': entry('Поиск по порталу...', 'Порталдан іздеу...', 'Search the portal...', 'Portalda ara...'),

  // Dashboard
  'Быстрые действия': entry('Быстрые действия', 'Жылдам әрекеттер', 'Quick actions', 'Hızlı işlemler'),
  'Мои группы': entry('Мои группы', 'Менің топтарым', 'My groups', 'Gruplarım'),
  'Журнал оценок': entry('Журнал оценок', 'Бағалар журналы', 'Gradebook', 'Not defteri'),
  'Посещаемость': entry('Посещаемость', 'Қатысу', 'Attendance', 'Devam'),
  'Анализ студентов': entry('Анализ студентов', 'Студенттерді талдау', 'Student analysis', 'Öğrenci analizi'),
  'AI Ассистент': entry('AI Ассистент', 'AI көмекші', 'AI Assistant', 'AI Asistan'),
  'AI Чат': entry('AI Чат', 'AI чат', 'AI Chat', 'AI Sohbet'),
  'Smart Learning': entry('Smart Learning', 'Smart Learning', 'Smart Learning', 'Smart Learning'),
  'Граф знаний': entry('Граф знаний', 'Білім графы', 'Knowledge graph', 'Bilgi grafiği'),
  'Повторение': entry('Повторение', 'Қайталау', 'Repetition', 'Tekrar'),
  'Стрики': entry('Стрики', 'Үздіксіз оқу күндері', 'Streaks', 'Seriler'),
  'Пользователей': entry('Пользователей', 'Пайдаланушылар', 'Users', 'Kullanıcılar'),
  'Студентов': entry('Студентов', 'Студенттер', 'Students', 'Öğrenciler'),
  'Преподавателей': entry('Преподавателей', 'Оқытушылар', 'Teachers', 'Öğretmenler'),
  'Групп': entry('Групп', 'Топтар', 'Groups', 'Gruplar'),
  'AI Провайдеры': entry('AI Провайдеры', 'AI провайдерлері', 'AI providers', 'AI sağlayıcıları'),
  'Последние пользователи': entry('Последние пользователи', 'Соңғы пайдаланушылар', 'Recent users', 'Son kullanıcılar'),
  'Мои студенты': entry('Мои студенты', 'Менің студенттерім', 'My students', 'Öğrencilerim'),
  'Предметов': entry('Предметов', 'Пәндер', 'Subjects', 'Dersler'),
  'Курируемых групп': entry('Курируемых групп', 'Жетекшілік ететін топтар', 'Curated groups', 'Danışmanlık grupları'),
  'Занятий сегодня': entry('Занятий сегодня', 'Бүгінгі сабақтар', 'Classes today', 'Bugünkü dersler'),
  'Должность': entry('Должность', 'Лауазым', 'Position', 'Pozisyon'),
  'Степень': entry('Степень', 'Дәреже', 'Degree', 'Derece'),
  'Стаж': entry('Стаж', 'Еңбек өтілі', 'Experience', 'Deneyim'),
  'Мои предметы': entry('Мои предметы', 'Менің пәндерім', 'My subjects', 'Derslerim'),
  'Предметы не назначены': entry('Предметы не назначены', 'Пәндер тағайындалмаған', 'No subjects assigned', 'Ders atanmamış'),
  'Курируемые группы': entry('Курируемые группы', 'Кураторлық топтар', 'Curated groups', 'Danışmanlık grupları'),
  'Нет курируемых групп': entry('Нет курируемых групп', 'Кураторлық топтар жоқ', 'No curated groups', 'Danışmanlık grubu yok'),
  'Расписание': entry('Расписание', 'Кесте', 'Schedule', 'Program'),
  'Нет занятий': entry('Нет занятий', 'Сабақ жоқ', 'No classes', 'Ders yok'),
  'AI Инструменты': entry('AI Инструменты', 'AI құралдары', 'AI tools', 'AI araçları'),
  'Анализ успеваемости, генерация тестов': entry('Анализ успеваемости, генерация тестов', 'Үлгерімді талдау және тест жасау', 'Performance analysis and test generation', 'Başarı analizi ve test üretimi'),
  'Индив. планы': entry('Индив. планы', 'Жеке жоспарлар', 'Individual plans', 'Bireysel planlar'),
  'Создание планов обучения для студентов': entry('Создание планов обучения для студентов', 'Студенттерге оқу жоспарларын құру', 'Create learning plans for students', 'Öğrenciler için öğrenme planı oluşturma'),
  'Баллы': entry('Баллы', 'Баллдар', 'Points', 'Puanlar'),
  'Уровень': entry('Уровень', 'Деңгей', 'Level', 'Seviye'),
  'Группа': entry('Группа', 'Топ', 'Group', 'Grup'),
  'Фокус недели': entry('Фокус недели', 'Аптаның фокусы', 'Weekly focus', 'Haftalık odak'),
  'Мой план →': entry('Мой план →', 'Менің жоспарым →', 'My plan →', 'Planım →'),
  'Держи темп!': entry('Держи темп!', 'Қарқыныңды сақта!', 'Keep the pace!', 'Tempoyu koru!'),
  'Задания': entry('Задания', 'Тапсырмалар', 'Tasks', 'Görevler'),
  'На этой неделе': entry('На этой неделе', 'Осы аптада', 'This week', 'Bu hafta'),
  'Всё расписание →': entry('Всё расписание →', 'Толық кесте →', 'Full schedule →', 'Tam program →'),
  'Студ. ID': entry('Студ. ID', 'Студент ID', 'Student ID', 'Öğrenci ID'),
  'Кредиты': entry('Кредиты', 'Кредиттер', 'Credits', 'Kredi'),
  'Форма': entry('Форма', 'Оқу түрі', 'Study form', 'Öğrenim şekli'),
  'Оплата': entry('Оплата', 'Төлем', 'Payment', 'Ödeme'),
  'Стипендия': entry('Стипендия', 'Стипендия', 'Scholarship', 'Burs'),
  'AI Рекомендации': entry('AI Рекомендации', 'AI ұсыныстары', 'AI recommendations', 'AI önerileri'),
  'Ваш GPA ниже 3.0. AI может помочь составить план улучшения!': entry('Ваш GPA ниже 3.0. AI может помочь составить план улучшения!', 'GPA 3.0-ден төмен. AI жақсарту жоспарын жасауға көмектеседі!', 'Your GPA is below 3.0. AI can help create an improvement plan!', 'GPA değeriniz 3.0 altında. AI gelişim planı hazırlamaya yardımcı olabilir!'),
  'Отличная успеваемость! Продолжайте в том же духе': entry('Отличная успеваемость! Продолжайте в том же духе', 'Үлгеріміңіз өте жақсы! Осы қарқынмен жалғастырыңыз', 'Excellent performance! Keep it up', 'Harika başarı! Böyle devam edin'),
  'Есть слабые предметы. Попросите AI составить план подтягивания!': entry('Есть слабые предметы. Попросите AI составить план подтягивания!', 'Әлсіз пәндер бар. AI-дан жақсарту жоспарын сұраңыз!', 'Some subjects need work. Ask AI to create a catch-up plan!', 'Zayıf dersler var. AI’dan gelişim planı isteyin!'),
  'Задайте AI любой вопрос по учебе!': entry('Задайте AI любой вопрос по учебе!', 'AI-ға оқу бойынша кез келген сұрақ қойыңыз!', 'Ask AI any study question!', 'AI’ya derslerle ilgili her şeyi sorun!'),
  'Спросить AI': entry('Спросить AI', 'AI-дан сұрау', 'Ask AI', 'AI’ya sor'),

  // Education
  'Оценки': entry('Оценки', 'Бағалар', 'Grades', 'Notlar'),
  'Транскрипт': entry('Транскрипт', 'Транскрипт', 'Transcript', 'Transkript'),
  'Детальный анализ успеваемости за семестр. Просматривайте текущие оценки, рубежные контроли (РК) и результаты по 15 учебным неделям.': entry('Детальный анализ успеваемости за семестр. Просматривайте текущие оценки, рубежные контроли (РК) и результаты по 15 учебным неделям.', 'Семестр бойынша үлгерімнің толық талдауы. Ағымдағы бағаларды, аралық бақылауларды (РК) және 15 оқу аптасының нәтижелерін қараңыз.', 'Detailed semester performance analysis. View current grades, midterms and results across 15 academic weeks.', 'Dönem başarısının ayrıntılı analizi. Güncel notları, ara sınavları ve 15 haftalık sonuçları görüntüleyin.'),
  'Средний балл': entry('Средний балл', 'Орташа балл', 'Average score', 'Ortalama puan'),
  'Оценок пока нет': entry('Оценок пока нет', 'Әзірге баға жоқ', 'No grades yet', 'Henüz not yok'),
  'Предмет': entry('Предмет', 'Пән', 'Subject', 'Ders'),
  'Текущие': entry('Текущие', 'Ағымдағы', 'Current', 'Güncel'),
  'Итоговый балл': entry('Итоговый балл', 'Қорытынды балл', 'Final score', 'Final puan'),
  '15-недельный прогресс': entry('15-недельный прогресс', '15 апталық прогресс', '15-week progress', '15 haftalık ilerleme'),
  'Неделя': entry('Неделя', 'Апта', 'Week', 'Hafta'),
  'Лекция': entry('Лекция', 'Дәріс', 'Lecture', 'Ders'),
  'Лаб.': entry('Лаб.', 'Зерт.', 'Lab', 'Lab'),
  'Лаборатория': entry('Лаборатория', 'Зертхана', 'Laboratory', 'Laboratuvar'),
  'Семинар': entry('Семинар', 'Семинар', 'Seminar', 'Seminer'),
  'Практика': entry('Практика', 'Практика', 'Practice', 'Uygulama'),
  'Экзамен': entry('Экзамен', 'Емтихан', 'Exam', 'Sınav'),
  'Финал': entry('Финал', 'Финал', 'Final', 'Final'),
  'Проект': entry('Проект', 'Жоба', 'Project', 'Proje'),
  'Посещ.': entry('Посещ.', 'Қатысу', 'Attend.', 'Devam'),
  'Домашняя работа': entry('Домашняя работа', 'Үй жұмысы', 'Homework', 'Ödev'),
  'Тест': entry('Тест', 'Тест', 'Test', 'Test'),
  'Рубеж': entry('Рубеж', 'Аралық бақылау', 'Midterm', 'Ara sınav'),
  'Программирование на Python': entry('Программирование на Python', 'Python бағдарламалау', 'Python programming', 'Python programlama'),
  'Базы данных': entry('Базы данных', 'Деректер базасы', 'Databases', 'Veritabanları'),
  'Информационная безопасность': entry('Информационная безопасность', 'Ақпараттық қауіпсіздік', 'Information security', 'Bilgi güvenliği'),
  'Дискретная математика': entry('Дискретная математика', 'Дискретті математика', 'Discrete mathematics', 'Ayrık matematik'),
  'Алгоритмы и структуры данных': entry('Алгоритмы и структуры данных', 'Алгоритмдер және деректер құрылымдары', 'Algorithms and data structures', 'Algoritmalar ve veri yapıları'),
  'Веб-разработка': entry('Веб-разработка', 'Веб-әзірлеу', 'Web development', 'Web geliştirme'),
  'Компьютерные сети': entry('Компьютерные сети', 'Компьютерлік желілер', 'Computer networks', 'Bilgisayar ağları'),
  'Ауд.': entry('Ауд.', 'Ауд.', 'Room', 'Derslik'),
  'Каб.': entry('Каб.', 'Ауд.', 'Room', 'Derslik'),
  'Кб.': entry('Кб.', 'Ауд.', 'Room', 'Derslik'),
  'Рейтинг': entry('Рейтинг', 'Рейтинг', 'Rating', 'Sıralama'),
  'В группе': entry('В группе', 'Топта', 'In group', 'Grupta'),
  'Выше среднего': entry('Выше среднего', 'Орташадан жоғары', 'Above average', 'Ortalamanın üstünde'),
  'XP баллы': entry('XP баллы', 'XP баллдары', 'XP points', 'XP puanları'),

  // AI
  'AI Аналитика': entry('AI Аналитика', 'AI аналитика', 'AI analytics', 'AI analitik'),
  'Персонализированный анализ вашей успеваемости': entry('Персонализированный анализ вашей успеваемости', 'Үлгеріміңіздің жекелендірілген талдауы', 'Personalized analysis of your performance', 'Başarınızın kişiselleştirilmiş analizi'),
  'Анализирую...': entry('Анализирую...', 'Талдап жатырмын...', 'Analyzing...', 'Analiz ediliyor...'),
  'Обновить анализ': entry('Обновить анализ', 'Талдауды жаңарту', 'Refresh analysis', 'Analizi yenile'),
  'Общая оценка:': entry('Общая оценка:', 'Жалпы баға:', 'Overall rating:', 'Genel değerlendirme:'),
  'Успеваемость по предметам': entry('Успеваемость по предметам', 'Пәндер бойынша үлгерім', 'Performance by subject', 'Derslere göre başarı'),
  'Сильные стороны': entry('Сильные стороны', 'Күшті жақтар', 'Strengths', 'Güçlü yönler'),
  'Области для улучшения': entry('Области для улучшения', 'Жақсарту бағыттары', 'Areas for improvement', 'Geliştirme alanları'),
  'AI Рекомендации (Groq Llama 3.3)': entry('AI Рекомендации (Groq Llama 3.3)', 'AI ұсыныстары (Groq Llama 3.3)', 'AI recommendations (Groq Llama 3.3)', 'AI önerileri (Groq Llama 3.3)'),
  'Новый чат': entry('Новый чат', 'Жаңа чат', 'New chat', 'Yeni sohbet'),
  'Нет чатов': entry('Нет чатов', 'Чаттар жоқ', 'No chats', 'Sohbet yok'),
  'Ваш личный интеллектуальный помощник': entry('Ваш личный интеллектуальный помощник', 'Сіздің жеке интеллектуалды көмекшіңіз', 'Your personal intelligent assistant', 'Kişisel akıllı yardımcınız'),
  'Контекст': entry('Контекст', 'Контекст', 'Context', 'Bağlam'),
  'Настройки контекста': entry('Настройки контекста', 'Контекст баптаулары', 'Context settings', 'Bağlam ayarları'),
  'Спросить о чем угодно... (Enter)': entry('Спросить о чем угодно... (Enter)', 'Кез келген сұрақ қойыңыз... (Enter)', 'Ask anything... (Enter)', 'Her şeyi sor... (Enter)'),
  'Код-ревью': entry('Код-ревью', 'Кодты тексеру', 'Code review', 'Kod inceleme'),
  'Объяснить тему': entry('Объяснить тему', 'Тақырыпты түсіндіру', 'Explain a topic', 'Konuyu açıkla'),
  'Учебный план': entry('Учебный план', 'Оқу жоспары', 'Study plan', 'Öğrenme planı'),
  'Подготовка к экзамену': entry('Подготовка к экзамену', 'Емтиханға дайындық', 'Exam preparation', 'Sınav hazırlığı'),
  'Анализ успеваемости': entry('Анализ успеваемости', 'Үлгерімді талдау', 'Performance analysis', 'Başarı analizi'),
  'Студенты в зоне риска': entry('Студенты в зоне риска', 'Тәуекел аймағындағы студенттер', 'At-risk students', 'Risk altındaki öğrenciler'),
  'План занятия': entry('План занятия', 'Сабақ жоспары', 'Lesson plan', 'Ders planı'),
  'Сгенерировать тест': entry('Сгенерировать тест', 'Тест құру', 'Generate a test', 'Test oluştur'),
  'Методические советы': entry('Методические советы', 'Әдістемелік кеңестер', 'Teaching tips', 'Yöntem önerileri'),
  'Отчёт по группе': entry('Отчёт по группе', 'Топ бойынша есеп', 'Group report', 'Grup raporu'),

  // Social
  'Чаты': entry('Чаты', 'Чаттар', 'Chats', 'Sohbetler'),
  'Посты': entry('Посты', 'Посттар', 'Posts', 'Gönderiler'),
  'Новости': entry('Новости', 'Жаңалықтар', 'News', 'Haberler'),
  'Новый пост': entry('Новый пост', 'Жаңа пост', 'New post', 'Yeni gönderi'),
  'Написать сообщение...': entry('Написать сообщение...', 'Хабарлама жазу...', 'Write a message...', 'Mesaj yaz...'),
  'Поиск чатов...': entry('Поиск чатов...', 'Чаттарды іздеу...', 'Search chats...', 'Sohbetlerde ara...'),
  'Голосовое сообщение': entry('Голосовое сообщение', 'Дауыстық хабарлама', 'Voice message', 'Sesli mesaj'),
  'Ответить': entry('Ответить', 'Жауап беру', 'Reply', 'Yanıtla'),
  'Реакция': entry('Реакция', 'Реакция', 'Reaction', 'Tepki'),
  'Отправлено': entry('Отправлено', 'Жіберілді', 'Sent', 'Gönderildi'),
  'Прочитано': entry('Прочитано', 'Оқылды', 'Read', 'Okundu'),
  'ред.': entry('ред.', 'өңд.', 'edited', 'düzenlendi'),

  // Admin and teacher
  'Админ панель': entry('Админ панель', 'Әкімші панелі', 'Admin panel', 'Yönetici paneli'),
  'Панель администратора': entry('Панель администратора', 'Әкімші панелі', 'Admin dashboard', 'Yönetici paneli'),
  'Управление пользователями': entry('Управление пользователями', 'Пайдаланушыларды басқару', 'User management', 'Kullanıcı yönetimi'),
  'Пользователь': entry('Пользователь', 'Пайдаланушы', 'User', 'Kullanıcı'),
  'Роль': entry('Роль', 'Рөл', 'Role', 'Rol'),
  'Контакты': entry('Контакты', 'Байланыстар', 'Contacts', 'İletişim'),
  'Статус': entry('Статус', 'Күй', 'Status', 'Durum'),
  'Действия': entry('Действия', 'Әрекеттер', 'Actions', 'İşlemler'),
  'Системные настройки': entry('Системные настройки', 'Жүйе баптаулары', 'System settings', 'Sistem ayarları'),
  'Конфигурация платформы EduAI': entry('Конфигурация платформы EduAI', 'EduAI платформасының конфигурациясы', 'EduAI platform configuration', 'EduAI platform yapılandırması'),
  'Общие': entry('Общие', 'Жалпы', 'General', 'Genel'),
  'Название': entry('Название', 'Атауы', 'Name', 'Ad'),
  'Версия': entry('Версия', 'Нұсқа', 'Version', 'Sürüm'),
  'Режим отладки': entry('Режим отладки', 'Жөндеу режимі', 'Debug mode', 'Hata ayıklama modu'),
  'Безопасность': entry('Безопасность', 'Қауіпсіздік', 'Security', 'Güvenlik'),
  'База данных': entry('База данных', 'Деректер базасы', 'Database', 'Veritabanı'),
  'Расширенная статистика': entry('Расширенная статистика', 'Кеңейтілген статистика', 'Advanced statistics', 'Gelişmiş istatistik'),
  'Репорты & Тикеты': entry('Репорты & Тикеты', 'Есептер және тикеттер', 'Reports & tickets', 'Raporlar ve talepler'),
  'Мониторинг проблем системы': entry('Мониторинг проблем системы', 'Жүйе мәселелерін бақылау', 'System issue monitoring', 'Sistem sorun izleme'),
  'Журнал Оценок': entry('Журнал Оценок', 'Бағалар журналы', 'Grade log', 'Not günlüğü'),
  'Мониторинг успеваемости': entry('Мониторинг успеваемости', 'Үлгерімді бақылау', 'Performance monitoring', 'Başarı izleme'),
  'Структура университета': entry('Структура университета', 'Университет құрылымы', 'University structure', 'Üniversite yapısı'),
  'Факультеты': entry('Факультеты', 'Факультеттер', 'Faculties', 'Fakülteler'),
  'Новый факультет': entry('Новый факультет', 'Жаңа факультет', 'New faculty', 'Yeni fakülte'),
  'Новая кафедра': entry('Новая кафедра', 'Жаңа кафедра', 'New department', 'Yeni bölüm'),
  'Новая специальность': entry('Новая специальность', 'Жаңа мамандық', 'New specialization', 'Yeni uzmanlık'),
  'Новая группа': entry('Новая группа', 'Жаңа топ', 'New group', 'Yeni grup'),
  'Студенты курируемых групп': entry('Студенты курируемых групп', 'Кураторлық топтардағы студенттер', 'Students from curated groups', 'Danışmanlık gruplarındaki öğrenciler'),
  'Поиск по имени или ID...': entry('Поиск по имени или ID...', 'Аты немесе ID бойынша іздеу...', 'Search by name or ID...', 'Ad veya ID ile ara...'),
  'Студенты не найдены': entry('Студенты не найдены', 'Студенттер табылмады', 'Students not found', 'Öğrenci bulunamadı'),
  'Управление курируемыми группами студентов': entry('Управление курируемыми группами студентов', 'Студенттердің кураторлық топтарын басқару', 'Manage curated student groups', 'Danışmanlık öğrenci gruplarını yönet'),
  'У вас нет курируемых групп': entry('У вас нет курируемых групп', 'Сізде кураторлық топтар жоқ', 'You have no curated groups', 'Danışmanlık grubunuz yok'),
  'Обратитесь к администратору для назначения группы': entry('Обратитесь к администратору для назначения группы', 'Топ тағайындау үшін әкімшіге хабарласыңыз', 'Contact an administrator to assign a group', 'Grup ataması için yöneticiyle iletişime geçin'),

  // Roles and statuses
  'student': entry('студент', 'студент', 'student', 'öğrenci'),
  'teacher': entry('преподаватель', 'оқытушы', 'teacher', 'öğretmen'),
  'curator': entry('куратор', 'куратор', 'curator', 'danışman'),
  'dean': entry('декан', 'декан', 'dean', 'dekan'),
  'department head': entry('зав. кафедрой', 'кафедра меңгерушісі', 'department head', 'bölüm başkanı'),
  'admin': entry('администратор', 'әкімші', 'administrator', 'yönetici'),
  'super admin': entry('суперадмин', 'бас әкімші', 'super admin', 'süper yönetici'),
  'it specialist': entry('IT-специалист', 'IT маманы', 'IT specialist', 'IT uzmanı'),
  'Очная': entry('Очная', 'Күндізгі', 'Full-time', 'Örgün'),
  'Заочная': entry('Заочная', 'Сырттай', 'Part-time', 'Yarı zamanlı'),
  'Грант': entry('Грант', 'Грант', 'Grant', 'Burs'),
  'Контракт': entry('Контракт', 'Келісімшарт', 'Contract', 'Sözleşme'),
  'Отлично': entry('Отлично', 'Өте жақсы', 'Excellent', 'Mükemmel'),
  'Хорошо': entry('Хорошо', 'Жақсы', 'Good', 'İyi'),
  'Удовлетв.': entry('Удовлетв.', 'Қанағаттанарлық', 'Satisfactory', 'Yeterli'),
  'Нужно улучшить': entry('Нужно улучшить', 'Жақсарту керек', 'Needs improvement', 'Geliştirilmeli'),

  // Smart
  'Когнитивное': entry('Когнитивное', 'Когнитивтік', 'Cognitive', 'Bilişsel'),
  'Адаптивность': entry('Адаптивность', 'Бейімделу', 'Adaptivity', 'Uyarlanabilirlik'),
  'Интервалы': entry('Интервалы', 'Интервалдар', 'Intervals', 'Aralıklar'),
  'Оповещения': entry('Оповещения', 'Ескертулер', 'Warnings', 'Uyarılar'),
  'Рекомендации': entry('Рекомендации', 'Ұсыныстар', 'Recommendations', 'Öneriler'),
  'Симулятор': entry('Симулятор', 'Симулятор', 'Simulator', 'Simülatör'),
  'Анти-лень': entry('Анти-лень', 'Белсенділік', 'Anti-procrastination', 'Erteleme önleme'),
}

const FALLBACK_REPLACEMENTS: Record<Exclude<Lang, 'ru'>, Array<[string, string]>> = {
  kk: [
    ['EduAI выбирает ближайшие шаги из вашего плана и превращает их в короткую работу на сегодня', 'EduAI жоспарыңыздағы ең жақын қадамдарды таңдап, бүгінгі қысқа жұмысқа айналдырады'],
    ['Система не просто показывает курс: она ведет слабую тему через короткий урок, практику, проверку и повтор', 'Жүйе жай ғана курс көрсетпейді: әлсіз тақырыпты қысқа сабақ, тәжірибе, тексеру және қайталау арқылы жүргізеді'],
    ['Откройте AI-план, чтобы получить маршрут подтягивания по слабым темам', 'Әлсіз тақырыптар бойынша жетілдіру маршрутын алу үшін AI-жоспарды ашыңыз'],
    ['План закрыт. Можно сгенерировать новый маршрут или перейти к более сложным темам', 'Жоспар аяқталды. Жаңа маршрут құруға немесе күрделірек тақырыптарға өтуге болады'],
    ['Тақырыптар бойынша қадамдар жасалғаннан кейін фокус пайда болады', 'Тақырыптар бойынша қадамдар жасалғаннан кейін фокус пайда болады'],
    ['Фокус появится после генерации шагов по темам', 'Тақырыптар бойынша қадамдар жасалғаннан кейін фокус пайда болады'],
    ['Индивидуальный план', 'Жеке жоспар'],
    ['Спринт подтягивания', 'Жетілдіру спринті'],
    ['Следующее действие', 'Келесі әрекет'],
    ['Все шаги выполнены', 'Барлық қадам орындалды'],
    ['Почему это помогает', 'Бұл неге көмектеседі'],
    ['Сейчас в фокусе', 'Қазір назарда'],
    ['План еще не создан', 'Жоспар әлі құрылмаған'],
    ['шагов осталось', 'қадам қалды'],
    ['шагов', 'қадам'],
    ['шаги', 'қадамдар'],
    ['шаг', 'қадам'],
    ['на сегодня', 'бүгінге'],
    ['Начать', 'Бастау'],
    ['Завершить', 'Аяқтау'],
    ['1. Понять', '1. Түсіну'],
    ['2. Закрепить', '2. Бекіту'],
    ['3. Проверить', '3. Тексеру'],
    ['5 минут: выписать пробел и правило темы', '5 минут: олқылық пен тақырып ережесін жазып алу'],
    ['20 минут: решить короткую практику без подсказок', '20 минут: қысқа практиканы көмексіз орындау'],
    ['5 минут: объяснить ответ самому себе', '5 минут: жауапты өзіңізге түсіндіру'],
    ['темы', 'тақырыптар'],
    ['В работе', 'Орындалуда'],
    ['в работе', 'орындалуда'],
    ['требует внимания', 'назар аударуды қажет етеді'],
    ['требуют внимания', 'назар аударуды қажет етеді'],
    ['слабых', 'әлсіз'],
    ['слабые', 'әлсіз'],
    ['слабая', 'әлсіз'],
    ['слабый', 'әлсіз'],
    ['завершено', 'аяқталды'],
    ['в работе', 'орындалуда'],
    ['темы силлабуса', 'силлабус тақырыптары'],
    ['тем силлабуса', 'силлабус тақырыптары'],
    ['по темам силлабуса', 'силлабус тақырыптары бойынша'],
    ['основание плана', 'жоспар негізі'],
    ['маршрут восстановления', 'үлгерімді қалпына келтіру маршруты'],
    ['микроурок', 'микросабақ'],
    ['мини-тест', 'шағын тест'],
    ['контрольная точка', 'бақылау нүктесі'],
    ['следующий шаг', 'келесі қадам'],
    ['ближайшее действие', 'келесі қадам'],
    ['профиль пользователя', 'пайдаланушы профилі'],
    ['последний вход', 'соңғы кіру'],
    ['Искусственный интеллект', 'Жасанды интеллект'],
    ['образовательная платформа', 'білім беру платформасы'],
    ['индивидуальный план', 'жеке жоспар'],
    ['индивидуальные планы', 'жеке жоспарлар'],
    ['учебный план', 'оқу жоспары'],
    ['план обучения', 'оқу жоспары'],
    ['успеваемость', 'үлгерім'],
    ['посещаемость', 'қатысу'],
    ['оценки', 'бағалар'],
    ['оценка', 'баға'],
    ['баллы', 'баллдар'],
    ['балл', 'балл'],
    ['предметы', 'пәндер'],
    ['предмет', 'пән'],
    ['расписание', 'кесте'],
    ['занятия', 'сабақтар'],
    ['занятие', 'сабақ'],
    ['студенты', 'студенттер'],
    ['студент', 'студент'],
    ['преподаватели', 'оқытушылар'],
    ['преподаватель', 'оқытушы'],
    ['пользователи', 'пайдаланушылар'],
    ['пользователь', 'пайдаланушы'],
    ['группы', 'топтар'],
    ['группа', 'топ'],
    ['факультеты', 'факультеттер'],
    ['факультет', 'факультет'],
    ['кафедры', 'кафедралар'],
    ['кафедра', 'кафедра'],
    ['специальности', 'мамандықтар'],
    ['специальность', 'мамандық'],
    ['новости', 'жаңалықтар'],
    ['посты', 'посттар'],
    ['чат', 'чат'],
    ['сообщения', 'хабарламалар'],
    ['сообщение', 'хабарлама'],
    ['академический профиль', 'академиялық профиль'],
    ['карьерная витрина', 'карьералық витрина'],
    ['профиль', 'профиль'],
    ['портфолио', 'портфолио'],
    ['проекты', 'жобалар'],
    ['проект', 'жоба'],
    ['сертификаты', 'сертификаттар'],
    ['сертификат', 'сертификат'],
    ['стажировки', 'тағылымдамалар'],
    ['стажировка', 'тағылымдама'],
    ['документы', 'құжаттар'],
    ['документ', 'құжат'],
    ['навыки', 'дағдылар'],
    ['навык', 'дағды'],
    ['подтверждено', 'расталды'],
    ['пройдено', 'аяқталды'],
    ['настройки', 'баптаулар'],
    ['безопасность', 'қауіпсіздік'],
    ['отчёты', 'есептер'],
    ['отчеты', 'есептер'],
    ['репорты', 'есептер'],
    ['данные', 'деректер'],
    ['база данных', 'деректер базасы'],
    ['рекомендации', 'ұсыныстар'],
    ['достижения', 'жетістіктер'],
    ['бонусы', 'бонустар'],
    ['тесты', 'тесттер'],
    ['квиз', 'квиз'],
    ['вопрос', 'сұрақ'],
    ['вопросы', 'сұрақтар'],
    ['ответ', 'жауап'],
    ['ответы', 'жауаптар'],
    ['создать', 'құру'],
    ['добавить', 'қосу'],
    ['обновить', 'жаңарту'],
    ['удалить', 'жою'],
    ['изменить', 'өзгерту'],
    ['сохранить', 'сақтау'],
    ['отправить', 'жіберу'],
    ['поиск', 'іздеу'],
    ['найдено', 'табылды'],
    ['нет', 'жоқ'],
    ['новый', 'жаңа'],
    ['новая', 'жаңа'],
    ['новые', 'жаңа'],
    ['все', 'барлығы'],
    ['всё', 'барлығы'],
    ['сегодня', 'бүгін'],
    ['неделя', 'апта'],
    ['недельный', 'апталық'],
    ['семестр', 'семестр'],
    ['курс', 'курс'],
    ['кредиты', 'кредиттер'],
    ['форма', 'оқу түрі'],
    ['оплата', 'төлем'],
    ['стипендия', 'стипендия'],
    ['статус', 'күй'],
    ['дата', 'күні'],
    ['автор', 'автор'],
    ['комментарий', 'пікір'],
    ['действия', 'әрекеттер'],
    ['создан', 'құрылды'],
    ['активный', 'белсенді'],
    ['неактивный', 'белсенді емес'],
    ['открыт', 'ашық'],
    ['закрыт', 'жабық'],
    ['решён', 'шешілді'],
    ['в работе', 'жұмыста'],
    ['средний', 'орташа'],
    ['общий', 'жалпы'],
    ['итоговый', 'қорытынды'],
    ['текущие', 'ағымдағы'],
    ['сильные стороны', 'күшті жақтар'],
    ['требуют внимания', 'назар аударуды қажет етеді'],
    ['тема', 'тақырып'],
    ['темы', 'тақырыптар'],
    ['тем', 'тақырып'],
    ['области для улучшения', 'жақсарту бағыттары'],
    ['риски', 'тәуекелдер'],
    ['под риском', 'тәуекелде'],
    ['низкий', 'төмен'],
    ['высокий', 'жоғары'],
    ['отлично', 'өте жақсы'],
    ['хорошо', 'жақсы'],
  ],
  en: [
    ['Искусственный интеллект', 'Artificial intelligence'],
    ['образовательная платформа', 'educational platform'],
    ['индивидуальный план', 'individual plan'],
    ['индивидуальные планы', 'individual plans'],
    ['учебный план', 'study plan'],
    ['план обучения', 'learning plan'],
    ['успеваемость', 'performance'],
    ['посещаемость', 'attendance'],
    ['оценки', 'grades'],
    ['оценка', 'grade'],
    ['баллы', 'points'],
    ['балл', 'point'],
    ['предметы', 'subjects'],
    ['предмет', 'subject'],
    ['расписание', 'schedule'],
    ['занятия', 'classes'],
    ['занятие', 'class'],
    ['студенты', 'students'],
    ['студент', 'student'],
    ['преподаватели', 'teachers'],
    ['преподаватель', 'teacher'],
    ['пользователи', 'users'],
    ['пользователь', 'user'],
    ['группы', 'groups'],
    ['группа', 'group'],
    ['факультеты', 'faculties'],
    ['факультет', 'faculty'],
    ['кафедры', 'departments'],
    ['кафедра', 'department'],
    ['специальности', 'specializations'],
    ['специальность', 'specialization'],
    ['новости', 'news'],
    ['посты', 'posts'],
    ['чат', 'chat'],
    ['сообщения', 'messages'],
    ['сообщение', 'message'],
    ['академический профиль', 'academic profile'],
    ['карьерная витрина', 'career showcase'],
    ['профиль', 'profile'],
    ['портфолио', 'portfolio'],
    ['проекты', 'projects'],
    ['проект', 'project'],
    ['сертификаты', 'certificates'],
    ['сертификат', 'certificate'],
    ['стажировки', 'internships'],
    ['стажировка', 'internship'],
    ['документы', 'documents'],
    ['документ', 'document'],
    ['навыки', 'skills'],
    ['навык', 'skill'],
    ['подтверждено', 'verified'],
    ['пройдено', 'completed'],
    ['настройки', 'settings'],
    ['безопасность', 'security'],
    ['отчёты', 'reports'],
    ['отчеты', 'reports'],
    ['репорты', 'reports'],
    ['данные', 'data'],
    ['база данных', 'database'],
    ['рекомендации', 'recommendations'],
    ['достижения', 'achievements'],
    ['бонусы', 'bonuses'],
    ['тесты', 'tests'],
    ['квиз', 'quiz'],
    ['вопросы', 'questions'],
    ['вопрос', 'question'],
    ['ответы', 'answers'],
    ['ответ', 'answer'],
    ['создать', 'create'],
    ['добавить', 'add'],
    ['обновить', 'refresh'],
    ['удалить', 'delete'],
    ['изменить', 'edit'],
    ['сохранить', 'save'],
    ['отправить', 'send'],
    ['поиск', 'search'],
    ['найдено', 'found'],
    ['нет', 'no'],
    ['новый', 'new'],
    ['новая', 'new'],
    ['новые', 'new'],
    ['все', 'all'],
    ['всё', 'all'],
    ['сегодня', 'today'],
    ['неделя', 'week'],
    ['недельный', 'weekly'],
    ['семестр', 'semester'],
    ['курс', 'course'],
    ['кредиты', 'credits'],
    ['форма', 'form'],
    ['оплата', 'payment'],
    ['стипендия', 'scholarship'],
    ['статус', 'status'],
    ['дата', 'date'],
    ['автор', 'author'],
    ['комментарий', 'comment'],
    ['действия', 'actions'],
    ['создан', 'created'],
    ['активный', 'active'],
    ['неактивный', 'inactive'],
    ['открыт', 'open'],
    ['закрыт', 'closed'],
    ['решён', 'resolved'],
    ['в работе', 'in progress'],
    ['средний', 'average'],
    ['общий', 'overall'],
    ['итоговый', 'final'],
    ['текущие', 'current'],
    ['сильные стороны', 'strengths'],
    ['требуют внимания', 'need attention'],
    ['тема', 'topic'],
    ['темы', 'topics'],
    ['тем', 'topics'],
    ['области для улучшения', 'areas for improvement'],
    ['риски', 'risks'],
    ['под риском', 'at risk'],
    ['низкий', 'low'],
    ['высокий', 'high'],
    ['отлично', 'excellent'],
    ['хорошо', 'good'],
  ],
  tr: [
    ['Искусственный интеллект', 'Yapay zeka'],
    ['образовательная платформа', 'eğitim platformu'],
    ['индивидуальный план', 'bireysel plan'],
    ['индивидуальные планы', 'bireysel planlar'],
    ['учебный план', 'öğrenme planı'],
    ['план обучения', 'öğrenme planı'],
    ['успеваемость', 'başarı'],
    ['посещаемость', 'devam'],
    ['оценки', 'notlar'],
    ['оценка', 'not'],
    ['баллы', 'puanlar'],
    ['балл', 'puan'],
    ['предметы', 'dersler'],
    ['предмет', 'ders'],
    ['расписание', 'program'],
    ['занятия', 'dersler'],
    ['занятие', 'ders'],
    ['студенты', 'öğrenciler'],
    ['студент', 'öğrenci'],
    ['преподаватели', 'öğretmenler'],
    ['преподаватель', 'öğretmen'],
    ['пользователи', 'kullanıcılar'],
    ['пользователь', 'kullanıcı'],
    ['группы', 'gruplar'],
    ['группа', 'grup'],
    ['факультеты', 'fakülteler'],
    ['факультет', 'fakülte'],
    ['кафедры', 'bölümler'],
    ['кафедра', 'bölüm'],
    ['специальности', 'uzmanlıklar'],
    ['специальность', 'uzmanlık'],
    ['новости', 'haberler'],
    ['посты', 'gönderiler'],
    ['чат', 'sohbet'],
    ['сообщения', 'mesajlar'],
    ['сообщение', 'mesaj'],
    ['академический профиль', 'akademik profil'],
    ['карьерная витрина', 'kariyer vitrini'],
    ['профиль', 'profil'],
    ['портфолио', 'portfolyo'],
    ['проекты', 'projeler'],
    ['проект', 'proje'],
    ['сертификаты', 'sertifikalar'],
    ['сертификат', 'sertifika'],
    ['стажировки', 'stajlar'],
    ['стажировка', 'staj'],
    ['документы', 'belgeler'],
    ['документ', 'belge'],
    ['навыки', 'beceriler'],
    ['навык', 'beceri'],
    ['подтверждено', 'doğrulandı'],
    ['пройдено', 'tamamlandı'],
    ['настройки', 'ayarlar'],
    ['безопасность', 'güvenlik'],
    ['отчёты', 'raporlar'],
    ['отчеты', 'raporlar'],
    ['репорты', 'raporlar'],
    ['данные', 'veriler'],
    ['база данных', 'veritabanı'],
    ['рекомендации', 'öneriler'],
    ['достижения', 'başarılar'],
    ['бонусы', 'bonuslar'],
    ['тесты', 'testler'],
    ['квиз', 'quiz'],
    ['вопросы', 'sorular'],
    ['вопрос', 'soru'],
    ['ответы', 'yanıtlar'],
    ['ответ', 'yanıt'],
    ['создать', 'oluştur'],
    ['добавить', 'ekle'],
    ['обновить', 'yenile'],
    ['удалить', 'sil'],
    ['изменить', 'düzenle'],
    ['сохранить', 'kaydet'],
    ['отправить', 'gönder'],
    ['поиск', 'arama'],
    ['найдено', 'bulundu'],
    ['нет', 'yok'],
    ['новый', 'yeni'],
    ['новая', 'yeni'],
    ['новые', 'yeni'],
    ['все', 'tümü'],
    ['всё', 'tümü'],
    ['сегодня', 'bugün'],
    ['неделя', 'hafta'],
    ['недельный', 'haftalık'],
    ['семестр', 'dönem'],
    ['курс', 'kurs'],
    ['кредиты', 'krediler'],
    ['форма', 'form'],
    ['оплата', 'ödeme'],
    ['стипендия', 'burs'],
    ['статус', 'durum'],
    ['дата', 'tarih'],
    ['автор', 'yazar'],
    ['комментарий', 'yorum'],
    ['действия', 'işlemler'],
    ['создан', 'oluşturuldu'],
    ['активный', 'aktif'],
    ['неактивный', 'pasif'],
    ['открыт', 'açık'],
    ['закрыт', 'kapalı'],
    ['решён', 'çözüldü'],
    ['в работе', 'işlemde'],
    ['средний', 'ortalama'],
    ['общий', 'genel'],
    ['итоговый', 'final'],
    ['текущие', 'güncel'],
    ['сильные стороны', 'güçlü yönler'],
    ['требуют внимания', 'dikkat gerekiyor'],
    ['тема', 'konu'],
    ['темы', 'konular'],
    ['тем', 'konu'],
    ['области для улучшения', 'geliştirme alanları'],
    ['риски', 'riskler'],
    ['под риском', 'risk altında'],
    ['низкий', 'düşük'],
    ['высокий', 'yüksek'],
    ['отлично', 'mükemmel'],
    ['хорошо', 'iyi'],
  ],
}

const MONTHS: Record<Exclude<Lang, 'ru'>, Array<[string, string]>> = {
  kk: [
    ['января', 'қаңтар'], ['февраля', 'ақпан'], ['марта', 'наурыз'], ['апреля', 'сәуір'],
    ['мая', 'мамыр'], ['июня', 'маусым'], ['июля', 'шілде'], ['августа', 'тамыз'],
    ['сентября', 'қыркүйек'], ['октября', 'қазан'], ['ноября', 'қараша'], ['декабря', 'желтоқсан'],
    ['понедельник', 'дүйсенбі'], ['вторник', 'сейсенбі'], ['среда', 'сәрсенбі'], ['четверг', 'бейсенбі'],
    ['пятница', 'жұма'], ['суббота', 'сенбі'], ['воскресенье', 'жексенбі'],
  ],
  en: [
    ['января', 'January'], ['февраля', 'February'], ['марта', 'March'], ['апреля', 'April'],
    ['мая', 'May'], ['июня', 'June'], ['июля', 'July'], ['августа', 'August'],
    ['сентября', 'September'], ['октября', 'October'], ['ноября', 'November'], ['декабря', 'December'],
    ['понедельник', 'Monday'], ['вторник', 'Tuesday'], ['среда', 'Wednesday'], ['четверг', 'Thursday'],
    ['пятница', 'Friday'], ['суббота', 'Saturday'], ['воскресенье', 'Sunday'],
  ],
  tr: [
    ['января', 'Ocak'], ['февраля', 'Şubat'], ['марта', 'Mart'], ['апреля', 'Nisan'],
    ['мая', 'Mayıs'], ['июня', 'Haziran'], ['июля', 'Temmuz'], ['августа', 'Ağustos'],
    ['сентября', 'Eylül'], ['октября', 'Ekim'], ['ноября', 'Kasım'], ['декабря', 'Aralık'],
    ['понедельник', 'Pazartesi'], ['вторник', 'Salı'], ['среда', 'Çarşamba'], ['четверг', 'Perşembe'],
    ['пятница', 'Cuma'], ['суббота', 'Cumartesi'], ['воскресенье', 'Pazar'],
  ],
}

const aliasToRussian = new Map<string, string>()
Object.entries(EXACT_TEXTS).forEach(([ru, translations]) => {
  aliasToRussian.set(normalizeKey(ru), ru)
  LANGS.forEach((lang) => aliasToRussian.set(normalizeKey(translations[lang]), ru))
})

const sortedFallback = {
  kk: buildSortedFallback('kk'),
  en: buildSortedFallback('en'),
  tr: buildSortedFallback('tr'),
}

const originalText = new WeakMap<Text, string>()
const lastText = new WeakMap<Text, string>()
const originalAttrs = new WeakMap<Element, Map<string, { original: string; last: string }>>()

let installed = false
let scheduled = false

export function installRuntimeLocalization() {
  if (installed || typeof document === 'undefined') return
  installed = true

  document.documentElement.lang = currentLang()
  i18n.on('languageChanged', () => {
    document.documentElement.lang = currentLang()
    scheduleApply()
  })

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach((node) => applyNode(node))
      } else if (mutation.type === 'characterData') {
        applyTextNode(mutation.target as Text)
      } else if (mutation.type === 'attributes') {
        applyAttributes(mutation.target as Element)
      }
    }
  })

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...ATTRIBUTE_NAMES, 'value'],
  })

  scheduleApply()
}

function currentLang(): Lang {
  const lang = (i18n.resolvedLanguage || i18n.language || 'ru').split('-')[0]
  return (LANGS.includes(lang as Lang) ? lang : 'ru') as Lang
}

function scheduleApply() {
  if (scheduled) return
  scheduled = true
  window.requestAnimationFrame(() => {
    scheduled = false
    applyNode(document.body)
  })
}

function applyNode(node: Node) {
  if (node.nodeType === Node.TEXT_NODE) {
    applyTextNode(node as Text)
    return
  }

  if (node.nodeType !== Node.ELEMENT_NODE) return
  const element = node as Element
  if (shouldSkipElement(element)) return

  applyAttributes(element)

  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
    acceptNode(textNode) {
      const parent = textNode.parentElement
      if (!parent || shouldSkipTextParent(parent)) return NodeFilter.FILTER_REJECT
      return NodeFilter.FILTER_ACCEPT
    },
  })

  let current = walker.nextNode()
  while (current) {
    applyTextNode(current as Text)
    current = walker.nextNode()
  }
}

function applyTextNode(node: Text) {
  const raw = node.data
  if (!raw || !raw.trim()) return

  const storedOriginal = originalText.get(node)
  const storedLast = lastText.get(node)
  const source = storedOriginal && raw === storedLast ? storedOriginal : raw
  const localized = localize(source)

  originalText.set(node, source)
  lastText.set(node, localized)

  if (localized !== raw) {
    node.data = localized
  }
}

function applyAttributes(element: Element) {
  if (shouldSkipElement(element)) return

  for (const attr of ATTRIBUTE_NAMES) {
    const value = element.getAttribute(attr)
    if (!value || !value.trim()) continue

    const store = getAttrStore(element)
    const item = store.get(attr)
    const source = item && value === item.last ? item.original : value
    const localized = localize(source)

    store.set(attr, { original: source, last: localized })
    if (localized !== value) element.setAttribute(attr, localized)
  }

  if (element instanceof HTMLInputElement && VALUE_INPUT_TYPES.has(element.type)) {
    const value = element.getAttribute('value')
    if (!value || !value.trim()) return

    const store = getAttrStore(element)
    const item = store.get('value')
    const source = item && value === item.last ? item.original : value
    const localized = localize(source)

    store.set('value', { original: source, last: localized })
    if (localized !== value) element.setAttribute('value', localized)
  }
}

function getAttrStore(element: Element) {
  let store = originalAttrs.get(element)
  if (!store) {
    store = new Map()
    originalAttrs.set(element, store)
  }
  return store
}

function localize(input: string): string {
  const lang = currentLang()
  const leading = input.match(/^\s*/)?.[0] ?? ''
  const trailing = input.match(/\s*$/)?.[0] ?? ''
  const core = input.trim()
  if (!shouldTranslate(core)) return input

  const repaired = repairMojibake(core)
  const normalized = normalizeKey(repaired)
  const canonical = aliasToRussian.get(normalized)
  if (canonical) return leading + EXACT_TEXTS[canonical][lang] + trailing

  if (lang === 'ru') return leading + repaired + trailing
  if (!shouldUseFallbackTranslation(repaired)) return leading + repaired + trailing

  const fallback = applyFallback(repaired, lang)
  return leading + fallback + trailing
}

export function localizeRuntimeText(input: string): string {
  return localize(input)
}

function shouldTranslate(text: string) {
  if (text.length > 1200) return false
  if (aliasToRussian.has(normalizeKey(text))) return true
  return /[А-Яа-яЁёӘәҚқІіҒғӨөҮүҰұҺһ]|[РС][\u0080-\u04FF]|[вВ][Ђ-џ]|рџ|Т[^\sA-Za-z]/.test(text)
}

function shouldUseFallbackTranslation(text: string) {
  if (text.length > 220) return false
  if (/@|https?:\/\/|www\.|\/api\/|[{}<>]/i.test(text)) return false
  if (/^\s*[\d\s.,:+#№-]+\s*$/.test(text)) return false
  if (looksLikeProtectedValue(text)) return false

  const words = text.split(/\s+/).filter(Boolean)
  if (words.length > 14 && /[.!?…]/.test(text)) return false
  if (words.length > 22) return false

  return true
}

function looksLikeProtectedValue(text: string) {
  const value = text.trim()
  if (!value) return true

  if (/^[A-ZА-ЯӘІҒҚҢӨҰҮҺ]{2,}-?\d{2,}(?:-\d+)?$/u.test(value)) return true
  if (/^[A-ZА-ЯӘІҒҚҢӨҰҮҺ]{2,}-\d{2,}-\d{2,}$/u.test(value)) return true
  if (/^[\w.-]+@[\w.-]+\.[A-Za-z]{2,}$/u.test(value)) return true

  const words = value.split(/\s+/).filter(Boolean)
  const uiWords = new Set([
    'профиль', 'страница', 'раздел', 'сводка', 'активность', 'последний', 'вход',
    'жоспар', 'бет', 'бөлім', 'белсенділік', 'соңғы', 'кіру',
  ])
  const lowerWords = words.map(word => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''))
  if (lowerWords.some(word => uiWords.has(word))) return false

  if (words.length >= 2 && words.length <= 5) {
    const nameLike = words.every(word => /^[A-ZА-ЯӘІҒҚҢӨҰҮҺ][a-zа-яәіңғүұқөһіё'-]+$/u.test(word))
    if (nameLike) return true
  }

  if (/^[A-Z][A-Za-z0-9 +/#:().-]{2,}$/u.test(value) && /[A-Z][a-z]/.test(value)) {
    return true
  }

  return false
}

export function repairMojibake(input: string): string {
  if (!/[РС][\u0080-\u04FF]|[вВ][Ђ-џ]|рџ|Т[^\sA-Za-z]/.test(input)) return input

  const bytes: number[] = []
  for (const char of Array.from(input)) {
    const code = char.charCodeAt(0)
    if (code < 128) {
      bytes.push(code)
      continue
    }
    const byte = cp1251ReverseMap.get(char)
    if (byte == null) return input
    bytes.push(byte)
  }

  const decoded = utf8Decoder.decode(new Uint8Array(bytes))
  if (!decoded || decoded.includes('\uFFFD')) return input
  return scoreReadable(decoded) > scoreReadable(input) ? decoded : input
}

function scoreReadable(text: string) {
  const cyrillic = (text.match(/[А-Яа-яЁёӘәҚқІіҒғӨөҮүҰұҺһ]/g) || []).length
  const latin = (text.match(/[A-Za-z]/g) || []).length
  const bad = (text.match(/[�]|[РС][\u0080-\u04FF]|[вВ][Ђ-џ]|рџ|Т[^\sA-Za-z]/g) || []).length
  return cyrillic * 3 + latin - bad * 8
}

function applyFallback(input: string, lang: Exclude<Lang, 'ru'> | Lang): string {
  if (lang === 'ru') return input
  let output = input

  for (const [source, target] of sortedFallback[lang]) {
    output = replaceCaseAware(output, source, target)
  }

  output = output
    .replace(/(\d+)\s*дн\./gi, lang === 'kk' ? '$1 күн' : lang === 'en' ? '$1 days' : '$1 gün')
    .replace(/(\d+)\s*лет/gi, lang === 'kk' ? '$1 жыл' : lang === 'en' ? '$1 years' : '$1 yıl')
    .replace(/(\d+)\s*студ\./gi, lang === 'kk' ? '$1 студ.' : lang === 'en' ? '$1 students' : '$1 öğr.')
    .replace(/(\d+)-й курс/gi, lang === 'kk' ? '$1-курс' : lang === 'en' ? 'Year $1' : '$1. sınıf')
    .replace(/(\d+)-недельный/gi, lang === 'kk' ? '$1 апталық' : lang === 'en' ? '$1-week' : '$1 haftalık')

  return output
}

function buildSortedFallback(lang: Exclude<Lang, 'ru'>) {
  const fromExact = Object.entries(EXACT_TEXTS)
    .filter(([source]) => source.length > 2)
    .map(([source, translations]) => [source, translations[lang]] as [string, string])

  return [...fromExact, ...MONTHS[lang], ...FALLBACK_REPLACEMENTS[lang]]
    .filter(([source, target]) => source !== target)
    .sort((a, b) => b[0].length - a[0].length)
}

function replaceCaseAware(input: string, source: string, target: string): string {
  const escaped = source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const startsWithWord = /^[\p{L}\p{N}]/u.test(source)
  const endsWithWord = /[\p{L}\p{N}]$/u.test(source)
  const pattern = `${startsWithWord ? '(^|[^\\p{L}\\p{N}])' : ''}(${escaped})${endsWithWord ? '(?=$|[^\\p{L}\\p{N}])' : ''}`
  const regex = new RegExp(pattern, 'giu')

  return input.replace(regex, (...args) => {
    const prefix = startsWithWord ? args[1] as string : ''
    const match = startsWithWord ? args[2] as string : args[1] as string
    const translated = (() => {
    if (match === match.toUpperCase()) return target.toUpperCase()
    if (match[0] === match[0].toUpperCase()) return target.charAt(0).toUpperCase() + target.slice(1)
    return target
    })()
    return `${prefix}${translated}`
  })
}

function normalizeKey(value: string) {
  return repairMojibake(value).replace(/\s+/g, ' ').trim().toLowerCase()
}

function shouldSkipElement(element: Element) {
  if (SKIP_TAGS.has(element.tagName)) return true
  if (element.closest('[data-no-localize="true"]')) return true
  return false
}

function shouldSkipTextParent(element: Element) {
  if (shouldSkipElement(element)) return true
  if (element instanceof HTMLTextAreaElement) return true
  if (element instanceof HTMLInputElement) return true
  if (element.closest('[contenteditable="true"]')) return true
  return false
}
