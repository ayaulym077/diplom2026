"""
Модели для коммуникации и социальных функций.
Включает: Chat, ChatMember, Message, AIChat, AIMessage, Post, Comment
"""
from datetime import datetime
from typing import Optional, List
from sqlalchemy import (
    String, Integer, Boolean, DateTime, Text, ForeignKey, 
    Enum as SQLEnum, JSON, UniqueConstraint
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database.connection import Base
import enum


class ChatType(enum.Enum):
    """Тип чата"""
    PRIVATE = "private"      # Личный чат (2 человека)
    GROUP = "group"          # Групповой чат
    CHANNEL = "channel"      # Канал (только чтение для участников)
    SUPPORT = "support"      # Чат поддержки


class MessageType(enum.Enum):
    """Тип сообщения"""
    TEXT = "text"
    IMAGE = "image"
    FILE = "file"
    VOICE = "voice"
    SYSTEM = "system"


class PostType(enum.Enum):
    """Тип публикации"""
    NEWS = "news"            # Новости
    ANNOUNCEMENT = "announcement"  # Объявление
    EVENT = "event"          # Мероприятие
    ACHIEVEMENT = "achievement"    # Достижение
    ARTICLE = "article"      # Статья
    POLL = "poll"            # Опрос


class Chat(Base):
    """Чат"""
    __tablename__ = "chats"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    
    # Название чата (для групповых)
    name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    # Описание
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Тип чата
    chat_type: Mapped[ChatType] = mapped_column(SQLEnum(ChatType), nullable=False)
    
    # Аватар чата
    avatar_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Создатель
    created_by_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    
    # Последнее сообщение (для превью)
    last_message_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    last_message_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    members: Mapped[List["ChatMember"]] = relationship("ChatMember", back_populates="chat", cascade="all, delete-orphan")
    messages: Mapped[List["Message"]] = relationship("Message", back_populates="chat", cascade="all, delete-orphan")


class ChatMember(Base):
    """Участник чата"""
    __tablename__ = "chat_members"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    chat_id: Mapped[int] = mapped_column(Integer, ForeignKey("chats.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Роль в чате
    role: Mapped[str] = mapped_column(String(20), default="member")  # admin, moderator, member
    
    # Дата вступления
    joined_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # Уведомления включены
    notifications_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    
    # Последнее прочитанное сообщение
    last_read_message_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    
    # Закреплен ли чат
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False)
    
    # Замьючен ли
    is_muted: Mapped[bool] = mapped_column(Boolean, default=False)
    
    # Связи
    chat: Mapped["Chat"] = relationship("Chat", back_populates="members")
    user: Mapped["User"] = relationship("User", back_populates="chat_memberships")
    
    __table_args__ = (
        UniqueConstraint('chat_id', 'user_id', name='unique_chat_member'),
    )


class Message(Base):
    """Сообщение в чате"""
    __tablename__ = "messages"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    chat_id: Mapped[int] = mapped_column(Integer, ForeignKey("chats.id", ondelete="CASCADE"), nullable=False)
    sender_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Тип сообщения
    message_type: Mapped[MessageType] = mapped_column(SQLEnum(MessageType), default=MessageType.TEXT)
    
    # Текст сообщения
    content: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Вложения (JSON массив URL)
    attachments: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    
    # Ответ на сообщение
    reply_to_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("messages.id"), nullable=True)
    
    # Пересланное сообщение
    forwarded_from_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("messages.id"), nullable=True)
    
    # Отредактировано
    is_edited: Mapped[bool] = mapped_column(Boolean, default=False)
    edited_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    # Удалено
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # Связи
    chat: Mapped["Chat"] = relationship("Chat", back_populates="messages")
    sender: Mapped["User"] = relationship("User", back_populates="messages")
    reactions: Mapped[List["MessageReaction"]] = relationship("MessageReaction", back_populates="message", cascade="all, delete-orphan")


class MessageReaction(Base):
    """Реакция на сообщение"""
    __tablename__ = "message_reactions"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    message_id: Mapped[int] = mapped_column(Integer, ForeignKey("messages.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Эмодзи реакции
    emoji: Mapped[str] = mapped_column(String(10), nullable=False)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # Связи
    message: Mapped["Message"] = relationship("Message", back_populates="reactions")
    
    __table_args__ = (
        UniqueConstraint('message_id', 'user_id', 'emoji', name='unique_reaction'),
    )


class AIChat(Base):
    """Чат с AI"""
    __tablename__ = "ai_chats"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Название чата
    title: Mapped[str] = mapped_column(String(255), default="Новый чат")
    
    # Тип AI инструмента (general, coding, medical, economics, etc.)
    tool_type: Mapped[str] = mapped_column(String(50), default="general")
    
    # Системный промпт
    system_prompt: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Модель AI
    ai_model: Mapped[str] = mapped_column(String(100), default="gpt-4-turbo")
    
    # Параметры (temperature и т.д.)
    parameters: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    
    # Количество сообщений
    message_count: Mapped[int] = mapped_column(Integer, default=0)
    
    # Токены использованы
    tokens_used: Mapped[int] = mapped_column(Integer, default=0)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    user: Mapped["User"] = relationship("User", back_populates="ai_chats")
    messages: Mapped[List["AIMessage"]] = relationship("AIMessage", back_populates="chat", cascade="all, delete-orphan", order_by="AIMessage.created_at")


class AIMessage(Base):
    """Сообщение в AI чате"""
    __tablename__ = "ai_messages"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    chat_id: Mapped[int] = mapped_column(Integer, ForeignKey("ai_chats.id", ondelete="CASCADE"), nullable=False)
    
    # Роль (user или assistant)
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    
    # Содержимое
    content: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Вложения (изображения для анализа и т.д.)
    attachments: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    
    # Токены использованы
    tokens: Mapped[int] = mapped_column(Integer, default=0)
    
    # Метаданные (для отладки)
    extra_data: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # Связи
    chat: Mapped["AIChat"] = relationship("AIChat", back_populates="messages")


class Post(Base):
    """Публикация (новости, объявления)"""
    __tablename__ = "posts"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    author_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Тип публикации
    post_type: Mapped[PostType] = mapped_column(SQLEnum(PostType), nullable=False)
    
    # Заголовок
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    
    # Содержимое (HTML/Markdown)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Краткое описание
    excerpt: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Изображение обложки
    cover_image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Вложения
    attachments: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    
    # Теги
    tags: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    
    # Видимость (все, факультет, группа, специальность)
    visibility: Mapped[str] = mapped_column(String(50), default="all")
    visibility_target_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    
    # Закреплен
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False)
    
    # Опубликован
    is_published: Mapped[bool] = mapped_column(Boolean, default=True)
    published_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    # Статистика
    views_count: Mapped[int] = mapped_column(Integer, default=0)
    likes_count: Mapped[int] = mapped_column(Integer, default=0)
    comments_count: Mapped[int] = mapped_column(Integer, default=0)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    comments: Mapped[List["Comment"]] = relationship("Comment", back_populates="post", cascade="all, delete-orphan")
    likes: Mapped[List["PostLike"]] = relationship("PostLike", back_populates="post", cascade="all, delete-orphan")


class Comment(Base):
    """Комментарий к публикации"""
    __tablename__ = "comments"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    post_id: Mapped[int] = mapped_column(Integer, ForeignKey("posts.id", ondelete="CASCADE"), nullable=False)
    author_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Ответ на комментарий
    parent_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("comments.id"), nullable=True)
    
    # Содержимое
    content: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Лайки
    likes_count: Mapped[int] = mapped_column(Integer, default=0)
    
    is_edited: Mapped[bool] = mapped_column(Boolean, default=False)
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    post: Mapped["Post"] = relationship("Post", back_populates="comments")
    replies: Mapped[List["Comment"]] = relationship("Comment", back_populates="parent")
    parent: Mapped[Optional["Comment"]] = relationship("Comment", back_populates="replies", remote_side=[id])


class PostLike(Base):
    """Лайк публикации"""
    __tablename__ = "post_likes"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    post_id: Mapped[int] = mapped_column(Integer, ForeignKey("posts.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # Связи
    post: Mapped["Post"] = relationship("Post", back_populates="likes")
    
    __table_args__ = (
        UniqueConstraint('post_id', 'user_id', name='unique_post_like'),
    )


# Импорт для избежания циклических зависимостей
from models.user import User
