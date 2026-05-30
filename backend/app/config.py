import warnings
from pydantic_settings import BaseSettings
from functools import lru_cache
from typing import Optional

_DEFAULT_SECRET = "dev-secret-key-change-in-production-min-32-chars"


class Settings(BaseSettings):
    # Core
    APP_NAME: str = "RoadSOS API"
    VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Security
    SECRET_KEY: str = _DEFAULT_SECRET
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://roadsos:CHANGE_ME@db:5432/roadsos"


    # Redis
    REDIS_URL: str = "redis://redis:6379"

    # Twilio (SMS/WhatsApp/Voice)
    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = ""
    TWILIO_PHONE_NUMBER: str = "+14155238886"
    TWILIO_WHATSAPP_FROM: str = "whatsapp:+14155238886"

    # FCM
    FCM_SERVER_KEY: Optional[str] = None
    FIREBASE_CREDENTIALS_PATH: Optional[str] = None

    # External services
    OSRM_BASE_URL: str = ""  # Optional; leave empty for haversine-only fallback
    OVERPASS_API_URL: str = "https://overpass-api.de/api/interpreter"

    # SOS
    MAX_SOS_RADIUS_KM: int = 25
    DEDUP_WINDOW_SECONDS: int = 60

    # Rate limiting
    RATE_LIMIT_SOS_PER_MINUTE: int = 5
    RATE_LIMIT_OTP_PER_MINUTE: int = 3

    # BIMSTEC OTP (demo: skip real SMS)
    OTP_BYPASS_CODE: str = "123456"  # For demo/testing
    SKIP_SMS_IN_DEV: bool = True
    ALLOW_OTP_BYPASS: bool = False  # Must be explicitly enabled alongside ENVIRONMENT=development

    # CORS — explicit origins for production
    ALLOWED_ORIGINS: str = ""  # Comma-separated, e.g. https://sos.roadsos.app,https://roadsos.app

    model_config = {"env_file": ".env", "extra": "ignore"}

    # ── Lowercase aliases used by service modules ─────────────────────────────
    @property
    def secret_key(self) -> str:  # noqa: N802
        return self.SECRET_KEY

    @property
    def algorithm(self) -> str:
        return self.ALGORITHM

    @property
    def access_token_expire_minutes(self) -> int:
        return self.ACCESS_TOKEN_EXPIRE_MINUTES

    @property
    def refresh_token_expire_days(self) -> int:
        return self.REFRESH_TOKEN_EXPIRE_DAYS

    @property
    def osrm_base_url(self) -> str:
        return self.OSRM_BASE_URL

    @property
    def twilio_account_sid(self) -> str:
        return self.TWILIO_ACCOUNT_SID

    @property
    def twilio_auth_token(self) -> str:
        return self.TWILIO_AUTH_TOKEN

    @property
    def twilio_from_phone(self) -> str:
        return self.TWILIO_PHONE_NUMBER

    @property
    def twilio_whatsapp_from(self) -> str:
        return self.TWILIO_WHATSAPP_FROM

    @property
    def firebase_credentials_path(self) -> Optional[str]:
        return self.FIREBASE_CREDENTIALS_PATH

    @property
    def firebase_configured(self) -> bool:
        return bool(self.FIREBASE_CREDENTIALS_PATH)

    @property
    def twilio_configured(self) -> bool:
        return (
            self.TWILIO_ACCOUNT_SID not in ("ACXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX", "")
            and self.TWILIO_AUTH_TOKEN not in ("your_auth_token", "your_auth_token_here", "")
        )


@lru_cache()
def get_settings() -> Settings:
    s = Settings()
    # ── Production guards ─────────────────────────────────────────────────────
    if s.ENVIRONMENT == "production":
        if s.SECRET_KEY == _DEFAULT_SECRET:
            raise RuntimeError(
                "[CRITICAL] SECRET_KEY is the default dev value. "
                "Set a cryptographically random SECRET_KEY before deploying to production!"
            )
        if "CHANGE_ME" in s.DATABASE_URL or "roadsos:roadsos" in s.DATABASE_URL:
            raise RuntimeError(
                "[CRITICAL] DATABASE_URL uses default dev credentials in production. "
                "Set a strong POSTGRES_PASSWORD in your .env file!"
            )
        if s.DEBUG:
            warnings.warn(
                "[WARNING] DEBUG=True in production environment. This leaks tracebacks!",
                stacklevel=2,
            )
        # ── OTP bypass is FORBIDDEN in production ─────────────────────────────
        if s.ALLOW_OTP_BYPASS:
            raise RuntimeError(
                "[CRITICAL SECURITY] ALLOW_OTP_BYPASS=True is FORBIDDEN in production. "
                "This allows anyone to log into any account using the code '123456'. "
                "Set ALLOW_OTP_BYPASS=False in your production .env file immediately!"
            )
    else:
        if s.SECRET_KEY == _DEFAULT_SECRET:
            warnings.warn(
                "[WARNING] Using default SECRET_KEY. Do NOT deploy to production without changing it!",
                stacklevel=2,
            )
        # ── Dev-mode bypass warning ───────────────────────────────────────────
        if s.ALLOW_OTP_BYPASS:
            import logging
            logging.getLogger("roadsos.security").warning(
                "[DEV ONLY] OTP bypass is ACTIVE. Any account can be accessed with code '%s'. "
                "Ensure ALLOW_OTP_BYPASS=False before production deployment.",
                s.OTP_BYPASS_CODE,
            )
    return s


settings = get_settings()
