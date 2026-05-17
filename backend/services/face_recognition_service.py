"""
Сервис для Face Recognition.
Использует библиотеку face_recognition для распознавания лиц.
"""
import io
import base64
import pickle
from typing import Optional, List, Tuple
import numpy as np
from PIL import Image
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from loguru import logger

from config.settings import settings
from models.user import User, FaceEncoding

# Попытка импорта face_recognition
try:
    import face_recognition
    FACE_RECOGNITION_AVAILABLE = True
except ImportError:
    FACE_RECOGNITION_AVAILABLE = False
    logger.warning("face_recognition library not available. Face recognition features will be disabled.")


class FaceRecognitionService:
    """Сервис для распознавания лиц"""
    
    def __init__(self):
        self.tolerance = settings.FACE_RECOGNITION_TOLERANCE
        self.model = settings.FACE_ENCODING_MODEL
    
    @property
    def is_available(self) -> bool:
        """Проверка доступности face recognition"""
        return FACE_RECOGNITION_AVAILABLE
    
    def _decode_image(self, image_data: str) -> Optional[np.ndarray]:
        """
        Декодирование изображения из base64 или загрузка из файла.
        
        Args:
            image_data: Base64 строка или путь к файлу
        
        Returns:
            numpy array с изображением или None
        """
        try:
            if image_data.startswith('data:image'):
                # Удаляем префикс data:image/...;base64,
                image_data = image_data.split(',')[1]
            
            # Декодируем base64
            image_bytes = base64.b64decode(image_data)
            image = Image.open(io.BytesIO(image_bytes))
            
            # Конвертируем в RGB если нужно
            if image.mode != 'RGB':
                image = image.convert('RGB')
            
            return np.array(image)
            
        except Exception as e:
            logger.error(f"Error decoding image: {e}")
            return None
    
    def _serialize_encoding(self, encoding: np.ndarray) -> bytes:
        """Сериализация face encoding в bytes"""
        return pickle.dumps(encoding)
    
    def _deserialize_encoding(self, data: bytes) -> np.ndarray:
        """Десериализация face encoding из bytes"""
        return pickle.loads(data)
    
    def detect_faces(self, image_data: str) -> List[dict]:
        """
        Обнаружение лиц на изображении.
        
        Args:
            image_data: Base64 изображение
        
        Returns:
            Список словарей с координатами лиц
        """
        if not self.is_available:
            return []
        
        image = self._decode_image(image_data)
        if image is None:
            return []
        
        face_locations = face_recognition.face_locations(image, model=self.model)
        
        return [
            {
                "top": top,
                "right": right,
                "bottom": bottom,
                "left": left
            }
            for top, right, bottom, left in face_locations
        ]
    
    def get_face_encoding(self, image_data: str) -> Optional[np.ndarray]:
        """
        Получение face encoding из изображения.
        
        Args:
            image_data: Base64 изображение
        
        Returns:
            numpy array с encoding или None
        """
        if not self.is_available:
            return None
        
        image = self._decode_image(image_data)
        if image is None:
            return None
        
        try:
            face_locations = face_recognition.face_locations(image, model=self.model)
            
            if not face_locations:
                logger.warning("No face detected in image")
                return None
            
            if len(face_locations) > 1:
                logger.warning(f"Multiple faces detected ({len(face_locations)}), using the first one")
            
            encodings = face_recognition.face_encodings(image, face_locations)
            
            if not encodings:
                return None
            
            return encodings[0]
            
        except Exception as e:
            logger.error(f"Error getting face encoding: {e}")
            return None
    
    def compare_faces(
        self, 
        known_encoding: np.ndarray, 
        unknown_encoding: np.ndarray
    ) -> Tuple[bool, float]:
        """
        Сравнение двух face encodings.
        
        Args:
            known_encoding: Известный encoding (из базы)
            unknown_encoding: Неизвестный encoding (новое фото)
        
        Returns:
            (is_match, distance) - совпадение и расстояние
        """
        if not self.is_available:
            return False, 1.0
        
        try:
            distances = face_recognition.face_distance([known_encoding], unknown_encoding)
            distance = float(distances[0])
            is_match = distance <= self.tolerance
            
            return is_match, distance
            
        except Exception as e:
            logger.error(f"Error comparing faces: {e}")
            return False, 1.0
    
    async def register_face(
        self,
        db: AsyncSession,
        user: User,
        image_data: str,
        source_image_url: Optional[str] = None
    ) -> bool:
        """
        Регистрация лица пользователя.
        
        Args:
            db: Сессия базы данных
            user: Пользователь
            image_data: Base64 изображение
            source_image_url: URL исходного изображения
        
        Returns:
            True если успешно
        """
        encoding = self.get_face_encoding(image_data)
        
        if encoding is None:
            logger.error(f"Could not get face encoding for user {user.id}")
            return False
        
        # Деактивируем старые encoding'и
        result = await db.execute(
            select(FaceEncoding)
            .where(FaceEncoding.user_id == user.id)
            .where(FaceEncoding.is_active == True)
        )
        old_encodings = result.scalars().all()
        
        for old_enc in old_encodings:
            old_enc.is_active = False
        
        # Создаем новый encoding
        face_encoding = FaceEncoding(
            user_id=user.id,
            encoding=self._serialize_encoding(encoding),
            source_image_url=source_image_url,
            is_active=True
        )
        
        db.add(face_encoding)
        await db.commit()
        
        logger.info(f"Registered face for user {user.id}")
        return True
    
    async def authenticate_by_face(
        self,
        db: AsyncSession,
        image_data: str
    ) -> Optional[User]:
        """
        Аутентификация по лицу.
        
        Args:
            db: Сессия базы данных
            image_data: Base64 изображение
        
        Returns:
            User если найден, иначе None
        """
        if not self.is_available:
            logger.warning("Face recognition not available")
            return None
        
        # Получаем encoding из фото
        unknown_encoding = self.get_face_encoding(image_data)
        
        if unknown_encoding is None:
            return None
        
        # Получаем все активные encoding'и
        result = await db.execute(
            select(FaceEncoding)
            .where(FaceEncoding.is_active == True)
        )
        face_encodings = result.scalars().all()
        
        best_match: Optional[FaceEncoding] = None
        best_distance = float('inf')
        
        for fe in face_encodings:
            known_encoding = self._deserialize_encoding(fe.encoding)
            is_match, distance = self.compare_faces(known_encoding, unknown_encoding)
            
            if is_match and distance < best_distance:
                best_match = fe
                best_distance = distance
        
        if best_match is None:
            return None
        
        # Получаем пользователя
        result = await db.execute(
            select(User)
            .where(User.id == best_match.user_id)
            .where(User.is_active == True)
        )
        user = result.scalar_one_or_none()
        
        if user:
            logger.info(f"Face authentication successful for user {user.id} (distance: {best_distance:.4f})")
        
        return user
    
    async def verify_face(
        self,
        db: AsyncSession,
        user: User,
        image_data: str
    ) -> Tuple[bool, float]:
        """
        Верификация лица пользователя (сравнение с сохраненным).
        
        Args:
            db: Сессия базы данных
            user: Пользователь
            image_data: Base64 изображение
        
        Returns:
            (is_verified, confidence)
        """
        if not self.is_available:
            return False, 0.0
        
        # Получаем сохраненный encoding
        result = await db.execute(
            select(FaceEncoding)
            .where(FaceEncoding.user_id == user.id)
            .where(FaceEncoding.is_active == True)
        )
        face_encoding = result.scalar_one_or_none()
        
        if not face_encoding:
            return False, 0.0
        
        # Получаем encoding из нового фото
        unknown_encoding = self.get_face_encoding(image_data)
        
        if unknown_encoding is None:
            return False, 0.0
        
        known_encoding = self._deserialize_encoding(face_encoding.encoding)
        is_match, distance = self.compare_faces(known_encoding, unknown_encoding)
        
        # Конвертируем distance в confidence (0-1)
        confidence = max(0, 1 - distance)
        
        return is_match, confidence
    
    async def delete_face_encoding(
        self,
        db: AsyncSession,
        user: User
    ) -> bool:
        """Удаление face encoding пользователя"""
        result = await db.execute(
            select(FaceEncoding)
            .where(FaceEncoding.user_id == user.id)
        )
        encodings = result.scalars().all()
        
        for encoding in encodings:
            await db.delete(encoding)
        
        await db.commit()
        return True


# Глобальный экземпляр сервиса
face_service = FaceRecognitionService()
