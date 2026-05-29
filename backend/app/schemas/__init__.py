"""Pydantic schemas package."""
from app.schemas.auth import (
    OTPSendRequest,
    OTPSendResponse,
    OTPVerifyRequest,
    OTPVerifyResponse,
    RefreshRequest,
    RefreshResponse,
)
from app.schemas.sos import (
    SOSTriggerRequest,
    SOSCancelRequest,
    SOSSyncRequest,
    SOSTriggerResponse,
    SOSCancelResponse,
    SOSSyncResponse,
    SensorSnapshot,
    LocationPayload,
)
from app.schemas.profile import (
    ProfileOut,
    ProfileUpdate,
    MedicalProfileOut,
    MedicalProfileUpdate,
    EmergencyContactOut,
    EmergencyContactCreate,
    VehicleOut,
    VehicleCreate,
)
from app.schemas.hazard import HazardOut, HazardReport, HazardReportResponse, HazardsResponse
from app.schemas.services import ServiceOut, NearbyServicesResponse, ServicesCacheResponse
from app.schemas.bystander import (
    BystanderProfileResponse,
    BystanderSOSRequest,
    BystanderSOSResponse,
    BystanderLocation,
    MaskedContact,
)
