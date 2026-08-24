from flask_sqlalchemy import SQLAlchemy
from datetime import datetime, timezone

db = SQLAlchemy()

class User(db.Model):
    __tablename__ = "user"
    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(100), nullable=False)
    email = db.Column(
        db.String(150),
        unique=True,
        nullable=False
    )
    password_hash = db.Column(
        db.String(255),
        nullable=True
    )
    google_id = db.Column(
        db.String(255),
        unique=True,
        nullable=True
    )
    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )


class StudentProfile(db.Model):
    __tablename__ = "student_profile"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("user.id"),
        nullable=False,
        unique=True
    )

    name = db.Column(db.String(100), nullable=False)
    age = db.Column(db.Integer)
    country = db.Column(db.String(100))

    education_level = db.Column(db.String(100))
    field_of_study = db.Column(db.String(100))
    target_degree = db.Column(db.String(100))

    academic_percentage = db.Column(db.Float)
    intake_year = db.Column(db.Integer)

    english_test = db.Column(db.String(50))
    english_score = db.Column(db.Float)

    preferred_countries = db.Column(db.Text)
    preferred_fields = db.Column(db.Text)

    budget = db.Column(db.Float)
    funding_preference = db.Column(db.String(50))
    work_preference = db.Column(db.Boolean)

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

class Chat(db.Model):
    __tablename__ = "chat"

    id = db.Column(
        db.Integer,
        primary_key=True
    )

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("user.id"),
        nullable=False
    )

    title = db.Column(
        db.String(255),
        nullable=False
    )
    
    is_pinned = db.Column(db.Boolean, default=False, nullable=False)

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    # Relationship with User
    user = db.relationship(
        "User",
        backref=db.backref(
            "chats",
            lazy=True,
            cascade="all, delete-orphan"
        )
    )

    # Relationship with Message
    messages = db.relationship(
        "Message",
        backref="chat",
        lazy=True,
        cascade="all, delete-orphan",
        order_by="Message.created_at"
    )


class Message(db.Model):
    __tablename__ = "message"

    id = db.Column(
        db.Integer,
        primary_key=True
    )

    chat_id = db.Column(
        db.Integer,
        db.ForeignKey("chat.id"),
        nullable=False
    )

    role = db.Column(
        db.String(20),
        nullable=False
    )

    content = db.Column(
        db.Text,
        nullable=False
    )

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )