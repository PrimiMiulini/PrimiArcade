"""Database tables. MySQL is the target (utf8mb4); tests also run on SQLite.

All timestamps are stored as naive UTC.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .extensions import db

# MySQL's BIGINT; SQLite needs plain INTEGER for autoincrement primary keys.
BigId = BigInteger().with_variant(Integer(), "sqlite")


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(db.Model):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(BigId, primary_key=True)
    username: Mapped[str] = mapped_column(String(20), nullable=False)
    # Lower-cased copy so "Prama" and "prama" can't both register, on any collation.
    username_key: Mapped[str] = mapped_column(String(20), nullable=False, unique=True)
    display_name: Mapped[str] = mapped_column(String(16), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    settings: Mapped[UserSettings | None] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")

    def public(self) -> dict:
        return {"id": self.id, "username": self.username, "displayName": self.display_name, "createdAt": iso(self.created_at)}


class AuthToken(db.Model):
    """A login. Only the SHA-256 of the token is stored, so a database leak doesn't leak sessions."""

    __tablename__ = "auth_tokens"

    id: Mapped[int] = mapped_column(BigId, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime)

    user: Mapped[User] = relationship()


class Game(db.Model):
    __tablename__ = "games"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(40), nullable=False, unique=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    def public(self) -> dict:
        return {"slug": self.slug, "name": self.name, "isActive": self.is_active}


class GameRun(db.Model):
    """A run ticket the server hands out before play. A score must name one, so
    the server knows when the run could have started and can only accept one
    score per ticket."""

    __tablename__ = "game_runs"

    id: Mapped[int] = mapped_column(BigId, primary_key=True)
    public_id: Mapped[str] = mapped_column(String(36), nullable=False, unique=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    game_id: Mapped[int] = mapped_column(ForeignKey("games.id"), nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime)


class GameScore(db.Model):
    """One accepted run of any game.

    The columns are named after Woodcutter. For Tower Up, `score` is the highest
    floor, `chops` the floors dropped, `stage` the world reached, and
    `character_id` is "-".
    """

    __tablename__ = "game_scores"
    __table_args__ = (Index("ix_game_scores_game_score", "game_id", "score"),)

    id: Mapped[int] = mapped_column(BigId, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    game_id: Mapped[int] = mapped_column(ForeignKey("games.id"), nullable=False)
    run_id: Mapped[int] = mapped_column(ForeignKey("game_runs.id", ondelete="CASCADE"), nullable=False, unique=True)
    score: Mapped[int] = mapped_column(Integer, nullable=False)
    chops: Mapped[int] = mapped_column(Integer, nullable=False)
    max_combo: Mapped[int] = mapped_column(Integer, nullable=False)
    stage: Mapped[int] = mapped_column(Integer, nullable=False)
    duration_ms: Mapped[int] = mapped_column(Integer, nullable=False)
    character_id: Mapped[str] = mapped_column(String(16), nullable=False)
    end_reason: Mapped[str] = mapped_column(String(16), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    user: Mapped[User] = relationship()


class PlayerStatistics(db.Model):
    """Lifetime totals per player per game, built only from accepted scores."""

    __tablename__ = "player_statistics"
    __table_args__ = (UniqueConstraint("user_id", "game_id", name="uq_player_statistics_user_game"),)

    id: Mapped[int] = mapped_column(BigId, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    game_id: Mapped[int] = mapped_column(ForeignKey("games.id"), nullable=False)
    best_score: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # The run that set best_score, for showing its details on the leaderboard.
    best_score_id: Mapped[int | None] = mapped_column(ForeignKey("game_scores.id", ondelete="SET NULL"))
    total_runs: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_chops: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    total_playtime_ms: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    best: Mapped[GameScore | None] = relationship(foreign_keys=[best_score_id])
    user: Mapped[User] = relationship()

    def public(self) -> dict:
        return {
            "bestScore": self.best_score,
            "totalRuns": self.total_runs,
            "totalChops": self.total_chops,
            "totalPlaytimeMs": self.total_playtime_ms,
            "updatedAt": iso(self.updated_at),
        }


class UserSettings(db.Model):
    __tablename__ = "user_settings"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    music_volume: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    sfx_volume: Mapped[int] = mapped_column(Integer, nullable=False, default=80)
    muted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    crt_effects: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    reduced_motion: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    user: Mapped[User] = relationship(back_populates="settings")

    def public(self) -> dict:
        return {
            "musicVolume": self.music_volume,
            "sfxVolume": self.sfx_volume,
            "muted": self.muted,
            "crtEffects": self.crt_effects,
            "reducedMotion": self.reduced_motion,
        }


class CloudSave(db.Model):
    """A player's Woodcutter save (progress + local records) for moving between devices.

    `revision` goes up by one on every write; a write must name the revision it
    replaces, so two devices can't silently overwrite each other.
    """

    __tablename__ = "cloud_saves"
    __table_args__ = (UniqueConstraint("user_id", "game_id", name="uq_cloud_saves_user_game"),)

    id: Mapped[int] = mapped_column(BigId, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    game_id: Mapped[int] = mapped_column(ForeignKey("games.id"), nullable=False)
    data: Mapped[str] = mapped_column(Text, nullable=False)
    revision: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)


def iso(value: datetime | None) -> str | None:
    return None if value is None else value.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")
