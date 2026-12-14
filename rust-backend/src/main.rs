use argon2::{
    Argon2, PasswordHash, PasswordHasher, PasswordVerifier,
    password_hash::{SaltString, rand_core::OsRng},
};
use axum::{
    Json, Router,
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    routing::{get, post},
};
use chrono::{DateTime, Duration, NaiveDate, Utc};
use jsonwebtoken::{Algorithm, DecodingKey, EncodingKey, Header, Validation, decode, encode};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sqlx::{FromRow, PgPool};
use std::{
    env,
    net::SocketAddr,
    time::{SystemTime, UNIX_EPOCH},
};
use uuid::Uuid;

const APP_NAME: &str = "Sistem Antrian Rust Pilot";
const VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Clone)]
struct AppState {
    db: PgPool,
}

#[derive(Serialize)]
struct HealthResponse {
    status: &'static str,
    app: &'static str,
    version: &'static str,
    database: &'static str,
}

#[derive(Serialize, FromRow)]
struct PublicBranch {
    id: Uuid,
    code: String,
    name: String,
    active: bool,
    address: Option<String>,
    city: Option<String>,
    province: Option<String>,
    hours: Option<String>,
    map_link: Option<String>,
    latitude: Option<f64>,
    longitude: Option<f64>,
}

#[derive(Serialize)]
struct ApiError {
    detail: &'static str,
}

#[derive(Deserialize)]
struct LoginRequest {
    email: String,
    password: String,
}

#[derive(Serialize)]
struct LoginResponse {
    access_token: String,
    token_type: &'static str,
    user: UserRead,
}

#[derive(Serialize)]
struct UserRead {
    id: Uuid,
    branch_id: Option<Uuid>,
    name: String,
    email: String,
    role: String,
    counter_id: Option<Uuid>,
    active: bool,
    password_change_count: i32,
    login_locked_until: Option<String>,
    login_blocked: bool,
    branch: Option<BranchIdentity>,
}

#[derive(Serialize)]
struct BranchIdentity {
    id: Uuid,
    code: String,
    name: String,
    active: bool,
}

#[derive(FromRow)]
struct UserRow {
    id: Uuid,
    branch_id: Option<Uuid>,
    name: String,
    email: String,
    password_hash: String,
    role: String,
    counter_id: Option<Uuid>,
    active: bool,
    password_change_count: i32,
    login_locked_until: Option<String>,
    login_locked: bool,
    login_blocked: bool,
    branch_code: Option<String>,
    branch_name: Option<String>,
    branch_active: Option<bool>,
}

#[derive(Serialize, Deserialize)]
struct Claims {
    sub: String,
    role: String,
    branch_id: Option<String>,
    counter_id: Option<String>,
    iat: usize,
    exp: usize,
}

#[derive(Deserialize)]
struct BranchQuery {
    branch: Option<String>,
}

#[derive(Deserialize)]
struct KioskTicketCreate {
    service_id: Uuid,
    customer_name: Option<String>,
    phone: Option<String>,
}

#[derive(Serialize, Deserialize)]
struct KioskTicketReceipt {
    ticket_code: String,
    service_name: String,
    branch_name: String,
    queued_at: DateTime<Utc>,
    token: String,
    customer_name: Option<String>,
    phone: Option<String>,
}

#[derive(FromRow)]
struct TicketStatusRow {
    id: Uuid,
    branch_id: Uuid,
    ticket_date: NaiveDate,
    service_id: Uuid,
    queue_number: i32,
    ticket_code: String,
    customer_name: Option<String>,
    phone: Option<String>,
    token: String,
    status: String,
    counter_id: Option<Uuid>,
    served_by: Option<Uuid>,
    call_count: i32,
    queued_at: DateTime<Utc>,
    called_at: Option<DateTime<Utc>>,
    started_at: Option<DateTime<Utc>>,
    completed_at: Option<DateTime<Utc>>,
    cancelled_at: Option<DateTime<Utc>>,
    xrf_reference: Option<String>,
    xrf_result: Option<String>,
    transaction_outcome: Option<String>,
    satisfaction_rating: Option<i32>,
    satisfaction_comment: Option<String>,
    created_at: DateTime<Utc>,
    service_code: String,
    service_name: String,
    service_duration: i32,
    service_active: bool,
    service_sort_order: i32,
    branch_name: String,
    counter_name: Option<String>,
    counter_branch_id: Option<Uuid>,
    counter_service_id: Option<Uuid>,
    counter_active: Option<bool>,
}

impl From<UserRow> for UserRead {
    fn from(user: UserRow) -> Self {
        let branch = match (
            user.branch_id,
            user.branch_code,
            user.branch_name,
            user.branch_active,
        ) {
            (Some(id), Some(code), Some(name), Some(active)) => Some(BranchIdentity {
                id,
                code,
                name,
                active,
            }),
            _ => None,
        };
        Self {
            id: user.id,
            branch_id: user.branch_id,
            name: user.name,
            email: user.email,
            role: user.role,
            counter_id: user.counter_id,
            active: user.active,
            password_change_count: user.password_change_count,
            login_locked_until: user.login_locked_until,
            login_blocked: user.login_blocked,
            branch,
        }
    }
}

const USER_SELECT: &str = "SELECT u.id, u.branch_id, u.name, u.email, u.password_hash, u.role,
            u.counter_id, u.active, u.password_change_count,
            u.login_locked_until::text AS login_locked_until,
            COALESCE(u.login_locked_until > now(), false) AS login_locked,
            u.login_blocked,
            b.code AS branch_code, b.name AS branch_name, b.active AS branch_active
     FROM users u LEFT JOIN branches b ON b.id = u.branch_id";

async fn get_user_by_email(db: &PgPool, email: &str) -> Result<Option<UserRow>, sqlx::Error> {
    sqlx::query_as::<_, UserRow>(&format!("{USER_SELECT} WHERE lower(u.email) = lower($1)"))
        .bind(email.trim())
        .fetch_optional(db)
        .await
}

async fn get_user_by_id(db: &PgPool, id: Uuid) -> Result<Option<UserRow>, sqlx::Error> {
    sqlx::query_as::<_, UserRow>(&format!("{USER_SELECT} WHERE u.id = $1"))
        .bind(id)
        .fetch_optional(db)
        .await
}

fn jwt_secret() -> Result<String, (StatusCode, Json<ApiError>)> {
    env::var("SECRET_KEY")
        .ok()
        .filter(|secret| secret.len() >= 32)
        .ok_or((
            StatusCode::SERVICE_UNAVAILABLE,
            Json(ApiError {
                detail: "SECRET_KEY harus berisi minimal 32 karakter",
            }),
        ))
}

fn unix_time() -> Result<usize, (StatusCode, Json<ApiError>)> {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs() as usize)
        .map_err(|_| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ApiError {
                    detail: "Jam sistem tidak valid",
                }),
            )
        })
}

fn normalize_kiosk_phone(phone: Option<String>) -> Result<Option<String>, &'static str> {
    let Some(phone) = phone
        .map(|phone| phone.trim().to_owned())
        .filter(|phone| !phone.is_empty())
    else {
        return Ok(None);
    };
    if phone.chars().count() > 32 {
        return Err("Nama pelanggan atau nomor telepon terlalu panjang");
    }
    if phone
        .chars()
        .any(|character| !(character.is_ascii_digit() || " +-()".contains(character)))
    {
        return Err("Format nomor HP/WhatsApp tidak valid");
    }
    let mut digits: String = phone.chars().filter(char::is_ascii_digit).collect();
    if digits.starts_with('0') {
        digits.replace_range(..1, "62");
    }
    if !(10..=15).contains(&digits.len()) || !digits.starts_with("62") {
        return Err("Format nomor HP/WhatsApp tidak valid (gunakan 10-15 digit nomor Indonesia)");
    }
    Ok(Some(digits))
}

fn claims_from_headers(headers: &HeaderMap) -> Result<Claims, (StatusCode, Json<ApiError>)> {
    let token = headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.strip_prefix("Bearer "))
        .ok_or((
            StatusCode::UNAUTHORIZED,
            Json(ApiError {
                detail: "Sesi tidak valid atau telah berakhir",
            }),
        ))?;
    let secret = jwt_secret()?;
    decode::<Claims>(
        token,
        &DecodingKey::from_secret(secret.as_bytes()),
        &Validation::new(Algorithm::HS256),
    )
    .map(|token| token.claims)
    .map_err(|_| {
        (
            StatusCode::UNAUTHORIZED,
            Json(ApiError {
                detail: "Sesi tidak valid atau telah berakhir",
            }),
        )
    })
}

async fn resolve_claim_branch(
    db: &PgPool,
    claims: &Claims,
    requested_code: Option<&str>,
) -> Result<(Uuid, String, String), (StatusCode, Json<ApiError>)> {
    let branch = if claims.role == "superadmin" {
        let code = requested_code.unwrap_or("PUSAT").trim().to_uppercase();
        sqlx::query_as::<_, (Uuid, String, String)>(
            "SELECT id, code, name FROM branches WHERE code = $1 AND active",
        )
        .bind(code)
        .fetch_optional(db)
        .await
        .map_err(|error| {
            tracing::error!(%error, "gagal membaca cabang");
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(ApiError {
                    detail: "Database tidak tersedia",
                }),
            )
        })?
    } else {
        let id = claims
            .branch_id
            .as_deref()
            .and_then(|value| Uuid::parse_str(value).ok())
            .ok_or((
                StatusCode::FORBIDDEN,
                Json(ApiError {
                    detail: "Pengguna belum ditugaskan ke cabang",
                }),
            ))?;
        sqlx::query_as::<_, (Uuid, String, String)>(
            "SELECT id, code, name FROM branches WHERE id = $1 AND active",
        )
        .bind(id)
        .fetch_optional(db)
        .await
        .map_err(|error| {
            tracing::error!(%error, "gagal membaca cabang pengguna");
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(ApiError {
                    detail: "Database tidak tersedia",
                }),
            )
        })?
        .filter(|(_, code, _)| {
            requested_code.is_none_or(|requested| requested.trim().eq_ignore_ascii_case(code))
        })
    };
    branch.ok_or((
        if claims.role == "superadmin" {
            StatusCode::NOT_FOUND
        } else {
            StatusCode::FORBIDDEN
        },
        Json(ApiError {
            detail: "Cabang tidak ditemukan atau tidak dapat diakses",
        }),
    ))
}

async fn active_claims(
    db: &PgPool,
    headers: &HeaderMap,
) -> Result<Claims, (StatusCode, Json<ApiError>)> {
    let mut claims = claims_from_headers(headers)?;
    let user_id = Uuid::parse_str(&claims.sub).map_err(|_| {
        (
            StatusCode::UNAUTHORIZED,
            Json(ApiError {
                detail: "Sesi tidak valid atau telah berakhir",
            }),
        )
    })?;
    let user = get_user_by_id(db, user_id)
        .await
        .map_err(|error| {
            tracing::error!(%error, "gagal memeriksa pengguna aktif");
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(ApiError {
                    detail: "Database tidak tersedia",
                }),
            )
        })?
        .filter(|user| user.active && !user.login_blocked)
        .ok_or((
            StatusCode::UNAUTHORIZED,
            Json(ApiError {
                detail: "Sesi tidak valid atau telah berakhir",
            }),
        ))?;
    claims.role = user.role;
    claims.branch_id = user.branch_id.map(|id| id.to_string());
    claims.counter_id = user.counter_id.map(|id| id.to_string());
    Ok(claims)
}

async fn create_kiosk_ticket(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<BranchQuery>,
    Json(payload): Json<KioskTicketCreate>,
) -> Result<(StatusCode, Json<KioskTicketReceipt>), (StatusCode, Json<ApiError>)> {
    let customer_name = payload.customer_name.map(|name| name.trim().to_owned());
    let customer_name = customer_name.filter(|name| !name.is_empty());
    if customer_name
        .as_ref()
        .is_some_and(|name| name.chars().count() > 120)
    {
        return Err((
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(ApiError {
                detail: "Nama pelanggan atau nomor telepon terlalu panjang",
            }),
        ));
    }
    let phone = normalize_kiosk_phone(payload.phone)
        .map_err(|detail| (StatusCode::UNPROCESSABLE_ENTITY, Json(ApiError { detail })))?;

    let claims = active_claims(&state.db, &headers).await?;
    let (branch_id, _, branch_name) =
        resolve_claim_branch(&state.db, &claims, query.branch.as_deref()).await?;
    let idempotency_key = headers
        .get("Idempotency-Key")
        .and_then(|value| value.to_str().ok())
        .map(str::trim)
        .filter(|value| !value.is_empty());
    if idempotency_key.is_some_and(|key| key.len() > 128) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(ApiError {
                detail: "Idempotency-Key terlalu panjang",
            }),
        ));
    }

    let mut tx = state.db.begin().await.map_err(|error| {
        tracing::error!(%error, "gagal memulai transaksi tiket");
        (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(ApiError {
                detail: "Database tidak tersedia",
            }),
        )
    })?;
    if let Some(key) = idempotency_key {
        let lock_key = format!("idempotency:{branch_id}:{key}");
        sqlx::query("SELECT pg_advisory_xact_lock(hashtext($1))")
            .bind(lock_key)
            .execute(&mut *tx)
            .await
            .map_err(|error| {
                tracing::error!(%error, "gagal mengunci permintaan idempotensi");
                (
                    StatusCode::SERVICE_UNAVAILABLE,
                    Json(ApiError {
                        detail: "Database tidak tersedia",
                    }),
                )
            })?;
        let cached: Option<Value> = sqlx::query_scalar(
            "SELECT receipt FROM kiosk_idempotency
             WHERE branch_id = $1 AND idempotency_key = $2 AND expires_at > now()",
        )
        .bind(branch_id)
        .bind(key)
        .fetch_optional(&mut *tx)
        .await
        .map_err(|error| {
            tracing::error!(%error, "gagal membaca permintaan idempotensi");
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(ApiError {
                    detail: "Database tidak tersedia",
                }),
            )
        })?;
        if let Some(receipt) = cached {
            let receipt = serde_json::from_value(receipt).map_err(|error| {
                tracing::error!(%error, "data idempotensi tiket rusak");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(ApiError {
                        detail: "Data tiket tersimpan tidak valid",
                    }),
                )
            })?;
            tx.commit().await.map_err(|error| {
                tracing::error!(%error, "gagal menyelesaikan transaksi idempotensi");
                (
                    StatusCode::SERVICE_UNAVAILABLE,
                    Json(ApiError {
                        detail: "Database tidak tersedia",
                    }),
                )
            })?;
            return Ok((StatusCode::CREATED, Json(receipt)));
        }
    }

    let service = sqlx::query_as::<_, (Uuid, String, String)>(
        "SELECT id, code, name FROM services
         WHERE id = $1 AND branch_id = $2 AND active",
    )
    .bind(payload.service_id)
    .bind(branch_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|error| {
        tracing::error!(%error, "gagal memeriksa layanan tiket");
        (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(ApiError {
                detail: "Database tidak tersedia",
            }),
        )
    })?
    .ok_or((
        StatusCode::NOT_FOUND,
        Json(ApiError {
            detail: "Layanan tidak ditemukan atau tidak aktif",
        }),
    ))?;

    let ticket_date: NaiveDate =
        sqlx::query_scalar("SELECT (now() AT TIME ZONE 'Asia/Jakarta')::date")
            .fetch_one(&mut *tx)
            .await
            .map_err(|error| {
                tracing::error!(%error, "gagal membaca tanggal antrean");
                (
                    StatusCode::SERVICE_UNAVAILABLE,
                    Json(ApiError {
                        detail: "Database tidak tersedia",
                    }),
                )
            })?;
    let queue_lock = format!("queue:{branch_id}:{ticket_date}:{}", payload.service_id);
    sqlx::query("SELECT pg_advisory_xact_lock(hashtext($1))")
        .bind(queue_lock)
        .execute(&mut *tx)
        .await
        .map_err(|error| {
            tracing::error!(%error, "gagal mengunci nomor antrean");
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(ApiError {
                    detail: "Database tidak tersedia",
                }),
            )
        })?;
    let queue_number: i32 = sqlx::query_scalar(
        "SELECT COALESCE(MAX(queue_number), 0) + 1
         FROM tickets WHERE branch_id = $1 AND service_id = $2 AND ticket_date = $3",
    )
    .bind(branch_id)
    .bind(payload.service_id)
    .bind(ticket_date)
    .fetch_one(&mut *tx)
    .await
    .map_err(|error| {
        tracing::error!(%error, "gagal menentukan nomor antrean");
        (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(ApiError {
                detail: "Database tidak tersedia",
            }),
        )
    })?;
    let ticket_code = format!("{}-{:03}", service.1, queue_number);
    let token = Uuid::new_v4().simple().to_string();
    let queued_at: DateTime<Utc> = sqlx::query_scalar(
        "INSERT INTO tickets
            (branch_id, ticket_date, service_id, queue_number, ticket_code,
             customer_name, phone, token, message_wa, queued_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'kiosk', clock_timestamp())
         RETURNING queued_at",
    )
    .bind(branch_id)
    .bind(ticket_date)
    .bind(payload.service_id)
    .bind(queue_number)
    .bind(&ticket_code)
    .bind(&customer_name)
    .bind(&phone)
    .bind(&token)
    .fetch_one(&mut *tx)
    .await
    .map_err(|error| {
        tracing::error!(%error, "gagal membuat tiket");
        (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(ApiError {
                detail: "Gagal membuat tiket",
            }),
        )
    })?;
    let receipt = KioskTicketReceipt {
        ticket_code,
        service_name: service.2,
        branch_name,
        queued_at,
        token,
        customer_name,
        phone,
    };
    if let Some(key) = idempotency_key {
        let receipt_json = serde_json::to_value(&receipt).map_err(|error| {
            tracing::error!(%error, "gagal membuat data idempotensi tiket");
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ApiError {
                    detail: "Gagal menyimpan tiket",
                }),
            )
        })?;
        sqlx::query(
            "INSERT INTO kiosk_idempotency
                (branch_id, idempotency_key, receipt, expires_at)
             VALUES ($1, $2, $3, now() + interval '120 seconds')
             ON CONFLICT (branch_id, idempotency_key)
             DO UPDATE SET receipt = EXCLUDED.receipt, expires_at = EXCLUDED.expires_at",
        )
        .bind(branch_id)
        .bind(key)
        .bind(receipt_json)
        .execute(&mut *tx)
        .await
        .map_err(|error| {
            tracing::error!(%error, "gagal menyimpan idempotensi tiket");
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(ApiError {
                    detail: "Database tidak tersedia",
                }),
            )
        })?;
    }
    tx.commit().await.map_err(|error| {
        tracing::error!(%error, "gagal menyimpan transaksi tiket");
        (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(ApiError {
                detail: "Gagal menyimpan tiket",
            }),
        )
    })?;
    Ok((StatusCode::CREATED, Json(receipt)))
}

async fn ticket_status(
    State(state): State<AppState>,
    Path(token): Path<String>,
) -> Result<Json<Value>, (StatusCode, Json<ApiError>)> {
    let row = sqlx::query_as::<_, TicketStatusRow>(
        "SELECT t.id, t.branch_id, t.ticket_date, t.service_id, t.queue_number,
                t.ticket_code, t.customer_name, t.phone, t.token, t.status,
                t.counter_id, t.served_by, t.call_count, t.queued_at, t.called_at,
                t.started_at, t.completed_at, t.cancelled_at, t.xrf_reference,
                t.xrf_result, t.transaction_outcome, t.satisfaction_rating,
                t.satisfaction_comment, t.created_at,
                s.code AS service_code, s.name AS service_name,
                s.avg_duration_minutes AS service_duration, s.active AS service_active,
                s.sort_order AS service_sort_order, b.name AS branch_name,
                c.name AS counter_name, c.branch_id AS counter_branch_id,
                c.service_id AS counter_service_id, c.active AS counter_active
         FROM tickets t
         JOIN services s ON s.id = t.service_id
         JOIN branches b ON b.id = t.branch_id
         LEFT JOIN counters c ON c.id = t.counter_id
         WHERE t.token = $1",
    )
    .bind(token)
    .fetch_optional(&state.db)
    .await
    .map_err(|error| {
        tracing::error!(%error, "gagal membaca status tiket");
        (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(ApiError {
                detail: "Database tidak tersedia",
            }),
        )
    })?
    .ok_or((
        StatusCode::NOT_FOUND,
        Json(ApiError {
            detail: "Tiket tidak ditemukan",
        }),
    ))?;

    let now = Utc::now();
    let ended_at = row
        .completed_at
        .as_ref()
        .or(row.cancelled_at.as_ref())
        .or(row.called_at.as_ref())
        .or(row.started_at.as_ref())
        .copied()
        .unwrap_or(row.created_at);
    let ended_ticket_expired = matches!(row.status.as_str(), "completed" | "skipped" | "cancelled")
        && ended_at + Duration::minutes(5) <= now;
    let third_call_expired = row.status == "called"
        && row.call_count >= 3
        && row
            .called_at
            .as_ref()
            .is_some_and(|called_at| *called_at + Duration::minutes(15) <= now);
    if row.transaction_outcome.as_deref() == Some("expired")
        || ended_ticket_expired
        || third_call_expired
    {
        if third_call_expired {
            sqlx::query(
                "UPDATE tickets
                 SET status = 'cancelled', cancelled_at = now(), transaction_outcome = 'expired'
                 WHERE id = $1 AND status = 'called' AND call_count >= 3",
            )
            .bind(row.id)
            .execute(&state.db)
            .await
            .map_err(|error| {
                tracing::error!(%error, "gagal menandai tiket kedaluwarsa");
                (
                    StatusCode::SERVICE_UNAVAILABLE,
                    Json(ApiError {
                        detail: "Database tidak tersedia",
                    }),
                )
            })?;
        }
        let detail = if matches!(row.status.as_str(), "completed" | "skipped" | "cancelled")
            && row.transaction_outcome.as_deref() != Some("expired")
        {
            "Antrian sudah tidak aktif. Silakan ambil nomor antrian baru di cabang Raja Emas Indonesia."
        } else {
            "Tiket Anda sudah kedaluwarsa (melebihi batas 15 menit setelah panggilan ke-3). Silakan ambil nomor antrian baru dari awal."
        };
        return Err((StatusCode::GONE, Json(ApiError { detail })));
    }

    let waiting_count: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM tickets
         WHERE branch_id = $1 AND service_id = $2 AND ticket_date = $3 AND status = 'waiting'",
    )
    .bind(row.branch_id)
    .bind(row.service_id)
    .bind(row.ticket_date)
    .fetch_one(&state.db)
    .await
    .map_err(|error| {
        tracing::error!(%error, "gagal menghitung antrean");
        (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(ApiError {
                detail: "Database tidak tersedia",
            }),
        )
    })?;
    let position: i64 = if row.status == "waiting" {
        sqlx::query_scalar(
            "SELECT count(*) + 1 FROM tickets
             WHERE branch_id = $1 AND service_id = $2 AND ticket_date = $3
               AND status = 'waiting' AND queue_number < $4",
        )
        .bind(row.branch_id)
        .bind(row.service_id)
        .bind(row.ticket_date)
        .bind(row.queue_number)
        .fetch_one(&state.db)
        .await
        .map_err(|error| {
            tracing::error!(%error, "gagal menghitung posisi antrean");
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(ApiError {
                    detail: "Database tidak tersedia",
                }),
            )
        })?
    } else {
        0
    };
    let current_serving_code: Option<String> = sqlx::query_scalar(
        "SELECT ticket_code FROM tickets
         WHERE branch_id = $1 AND service_id = $2 AND ticket_date = $3
           AND status IN ('called', 'serving')
         ORDER BY called_at DESC NULLS LAST, started_at DESC NULLS LAST, id DESC
         LIMIT 1",
    )
    .bind(row.branch_id)
    .bind(row.service_id)
    .bind(row.ticket_date)
    .fetch_optional(&state.db)
    .await
    .map_err(|error| {
        tracing::error!(%error, "gagal membaca tiket yang sedang dilayani");
        (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(ApiError {
                detail: "Database tidak tersedia",
            }),
        )
    })?;
    let estimate_minutes = position as i32 * row.service_duration;
    let counter = row.counter_id.map(|id| {
        json!({
            "id": id,
            "branch_id": row.counter_branch_id,
            "name": row.counter_name,
            "service_id": row.counter_service_id,
            "active": row.counter_active
        })
    });
    Ok(Json(json!({
        "id": row.id,
        "branch_id": row.branch_id,
        "ticket_date": row.ticket_date,
        "service_id": row.service_id,
        "queue_number": row.queue_number,
        "ticket_code": row.ticket_code,
        "customer_name": row.customer_name,
        "phone": row.phone,
        "token": row.token,
        "status": row.status,
        "counter_id": row.counter_id,
        "served_by": row.served_by,
        "call_count": row.call_count,
        "queued_at": row.queued_at,
        "called_at": row.called_at,
        "started_at": row.started_at,
        "completed_at": row.completed_at,
        "cancelled_at": row.cancelled_at,
        "xrf_reference": row.xrf_reference,
        "xrf_result": row.xrf_result,
        "transaction_outcome": row.transaction_outcome,
        "satisfaction_rating": row.satisfaction_rating,
        "satisfaction_comment": row.satisfaction_comment,
        "created_at": row.created_at,
        "service": {
            "id": row.service_id,
            "branch_id": row.branch_id,
            "code": row.service_code,
            "name": row.service_name,
            "avg_duration_minutes": row.service_duration,
            "active": row.service_active,
            "sort_order": row.service_sort_order
        },
        "counter": counter,
        "position": position,
        "estimate_minutes": estimate_minutes,
        "waiting_count": waiting_count,
        "branch_name": row.branch_name,
        "current_serving_code": current_serving_code
    })))
}

async fn login(
    State(state): State<AppState>,
    Json(payload): Json<LoginRequest>,
) -> Result<Json<LoginResponse>, (StatusCode, Json<ApiError>)> {
    let user = get_user_by_email(&state.db, &payload.email)
        .await
        .map_err(|error| {
            tracing::error!(%error, "gagal membaca pengguna untuk login");
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(ApiError {
                    detail: "Database tidak tersedia",
                }),
            )
        })?
        .ok_or((
            StatusCode::UNAUTHORIZED,
            Json(ApiError {
                detail: "Email atau password salah",
            }),
        ))?;
    if user.login_blocked || !user.active {
        return Err((
            StatusCode::FORBIDDEN,
            Json(ApiError {
                detail: "Akun tidak aktif atau diblokir",
            }),
        ));
    }
    if user.login_locked {
        return Err((
            StatusCode::TOO_MANY_REQUESTS,
            Json(ApiError {
                detail: "Terlalu banyak percobaan login. Tunggu sebelum mencoba kembali.",
            }),
        ));
    }
    let password_matches = PasswordHash::new(&user.password_hash)
        .ok()
        .is_some_and(|hash| {
            Argon2::default()
                .verify_password(payload.password.as_bytes(), &hash)
                .is_ok()
        });
    if !password_matches {
        let failures: (i32, bool) = sqlx::query_as(
            "UPDATE users
             SET login_failed_attempts = login_failed_attempts + 1,
                 login_locked_until = CASE
                     WHEN login_failed_attempts + 1 = 5 THEN now() + interval '5 minutes'
                     WHEN login_failed_attempts + 1 = 8 THEN now() + interval '10 minutes'
                     ELSE login_locked_until
                 END,
                 login_blocked = login_failed_attempts + 1 >= 9
             WHERE id = $1
             RETURNING login_failed_attempts, login_blocked",
        )
        .bind(user.id)
        .fetch_one(&state.db)
        .await
        .map_err(|error| {
            tracing::error!(%error, "gagal mencatat kegagalan login");
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(ApiError {
                    detail: "Database tidak tersedia",
                }),
            )
        })?;
        if failures.1 {
            return Err((
                StatusCode::FORBIDDEN,
                Json(ApiError {
                    detail: "Akun diblokir setelah terlalu banyak percobaan login",
                }),
            ));
        }
        if failures.0 == 5 || failures.0 == 8 {
            let minutes = if failures.0 == 5 { 5 } else { 10 };
            return Err((
                StatusCode::TOO_MANY_REQUESTS,
                Json(ApiError {
                    detail: if minutes == 5 {
                        "Terlalu banyak percobaan login. Tunggu 5 menit."
                    } else {
                        "Terlalu banyak percobaan login. Tunggu 10 menit."
                    },
                }),
            ));
        }
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(ApiError {
                detail: if failures.0 < 5 {
                    "Email atau password salah"
                } else {
                    "Email atau password salah; akun akan diblokir setelah 9 percobaan"
                },
            }),
        ));
    }
    sqlx::query(
        "UPDATE users SET login_failed_attempts = 0, login_locked_until = NULL WHERE id = $1",
    )
    .bind(user.id)
    .execute(&state.db)
    .await
    .map_err(|error| {
        tracing::error!(%error, "gagal mereset percobaan login");
        (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(ApiError {
                detail: "Database tidak tersedia",
            }),
        )
    })?;

    let now = unix_time()?;
    let claims = Claims {
        sub: user.id.to_string(),
        role: user.role.clone(),
        branch_id: user.branch_id.map(|id| id.to_string()),
        counter_id: user.counter_id.map(|id| id.to_string()),
        iat: now,
        exp: now + 8 * 60 * 60,
    };
    let secret = jwt_secret()?;
    let token = encode(
        &Header::new(Algorithm::HS256),
        &claims,
        &EncodingKey::from_secret(secret.as_bytes()),
    )
    .map_err(|error| {
        tracing::error!(%error, "gagal membuat token login");
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ApiError {
                detail: "Gagal membuat token",
            }),
        )
    })?;
    Ok(Json(LoginResponse {
        access_token: token,
        token_type: "bearer",
        user: user.into(),
    }))
}

async fn me(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<UserRead>, (StatusCode, Json<ApiError>)> {
    let claims = claims_from_headers(&headers)?;
    let user_id = Uuid::parse_str(&claims.sub).map_err(|_| {
        (
            StatusCode::UNAUTHORIZED,
            Json(ApiError {
                detail: "Sesi tidak valid atau telah berakhir",
            }),
        )
    })?;
    let user = get_user_by_id(&state.db, user_id)
        .await
        .map_err(|error| {
            tracing::error!(%error, "gagal membaca pengguna aktif");
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(ApiError {
                    detail: "Database tidak tersedia",
                }),
            )
        })?
        .filter(|user| user.active && !user.login_blocked)
        .ok_or((
            StatusCode::UNAUTHORIZED,
            Json(ApiError {
                detail: "Sesi tidak valid atau telah berakhir",
            }),
        ))?;
    Ok(Json(user.into()))
}

async fn health(State(state): State<AppState>) -> (StatusCode, Json<HealthResponse>) {
    let database_ok = sqlx::query("SELECT 1").execute(&state.db).await.is_ok();
    let response = HealthResponse {
        status: if database_ok { "ok" } else { "degraded" },
        app: APP_NAME,
        version: VERSION,
        database: if database_ok { "ok" } else { "unavailable" },
    };
    let status = if database_ok {
        StatusCode::OK
    } else {
        StatusCode::SERVICE_UNAVAILABLE
    };
    (status, Json(response))
}

async fn public_branches(
    State(state): State<AppState>,
) -> Result<Json<Vec<PublicBranch>>, (StatusCode, Json<ApiError>)> {
    let branches = sqlx::query_as::<_, PublicBranch>(
        "SELECT id, code, name, active,
                NULL::TEXT AS address, NULL::TEXT AS city,
                province, NULL::TEXT AS hours, NULL::TEXT AS map_link,
                NULL::DOUBLE PRECISION AS latitude, NULL::DOUBLE PRECISION AS longitude
         FROM branches
         WHERE active
         ORDER BY name",
    )
    .fetch_all(&state.db)
    .await
    .map_err(|error| {
        tracing::error!(%error, "gagal membaca daftar cabang");
        (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(ApiError {
                detail: "Database unavailable",
            }),
        )
    })?;
    Ok(Json(branches))
}

async fn bootstrap_local_queue(db: &PgPool) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO branches (id, code, name)
         VALUES ('00000000-0000-0000-0000-000000000001', 'PUSAT', 'Cabang Pusat')
         ON CONFLICT (code) DO NOTHING",
    )
    .execute(db)
    .await?;
    let branch_id: Uuid = sqlx::query_scalar("SELECT id FROM branches WHERE code = 'PUSAT'")
        .fetch_one(db)
        .await?;

    for (code, name, duration, sort_order) in [
        ("C", "BELI", 12_i32, 1_i32),
        ("A", "JUAL", 10, 2),
        ("B", "CEK BARANG", 8, 3),
        ("D", "TANYA HARGA", 6, 4),
    ] {
        sqlx::query(
            "INSERT INTO services (branch_id, code, name, avg_duration_minutes, sort_order)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (branch_id, code) DO NOTHING",
        )
        .bind(branch_id)
        .bind(code)
        .bind(name)
        .bind(duration)
        .bind(sort_order)
        .execute(db)
        .await?;
    }

    for (counter_no, service_code) in [(1_i32, "A"), (2, "B"), (3, "C")] {
        sqlx::query(
            "INSERT INTO counters (branch_id, name, service_id)
             SELECT $1, $2, id FROM services
             WHERE branch_id = $1 AND code = $3
             ON CONFLICT (branch_id, name) DO NOTHING",
        )
        .bind(branch_id)
        .bind(format!("Counter {counter_no}"))
        .bind(service_code)
        .execute(db)
        .await?;
    }

    Ok(())
}

async fn bootstrap_local_admin(db: &PgPool) -> Result<(), Box<dyn std::error::Error>> {
    let email = env::var("ADMIN_EMAIL")
        .unwrap_or_default()
        .trim()
        .to_lowercase();
    let password = env::var("ADMIN_PASSWORD").unwrap_or_default();
    if email.is_empty() && password.is_empty() {
        tracing::warn!("ADMIN_EMAIL/ADMIN_PASSWORD tidak diatur; login Rust belum dapat digunakan");
        return Ok(());
    }
    if email.is_empty() || password.is_empty() {
        return Err("ADMIN_EMAIL dan ADMIN_PASSWORD harus diisi bersama".into());
    }
    if password.len() < 10 {
        return Err("ADMIN_PASSWORD harus memiliki minimal 10 karakter".into());
    }
    if env::var("SECRET_KEY").map_or(true, |secret| secret.len() < 32) {
        return Err("SECRET_KEY harus berisi minimal 32 karakter".into());
    }
    let existing_user =
        sqlx::query_scalar::<_, Uuid>("SELECT id FROM users WHERE lower(email) = lower($1)")
            .bind(&email)
            .fetch_optional(db)
            .await?;
    if existing_user.is_some() {
        return Ok(());
    }

    let salt = SaltString::generate(&mut OsRng);
    let password_hash = Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map_err(|error| std::io::Error::other(error.to_string()))?
        .to_string();
    let name = email.split('@').next().unwrap_or("Super Admin").to_owned();
    sqlx::query(
        "INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'superadmin')",
    )
    .bind(name)
    .bind(email)
    .bind(password_hash)
    .execute(db)
    .await?;
    tracing::info!("Akun superadmin lokal dibuat dari environment");
    Ok(())
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_env_filter(
            env::var("RUST_LOG").unwrap_or_else(|_| "antrian_rust_pilot=info".to_owned()),
        )
        .init();

    let database_url = env::var("DATABASE_URL")?;
    let db = PgPool::connect(&database_url).await?;
    sqlx::migrate!().run(&db).await?;
    bootstrap_local_queue(&db).await?;
    bootstrap_local_admin(&db).await?;
    let address: SocketAddr = format!(
        "{}:{}",
        env::var("HOST").unwrap_or_else(|_| "0.0.0.0".to_owned()),
        env::var("PORT").unwrap_or_else(|_| "8000".to_owned())
    )
    .parse()?;

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/auth/login", post(login))
        .route("/api/auth/me", get(me))
        .route("/api/public/branches", get(public_branches))
        .route("/api/kiosk/tickets", post(create_kiosk_ticket))
        .route("/api/tickets/{token}", get(ticket_status))
        .with_state(AppState { db });

    let listener = tokio::net::TcpListener::bind(address).await?;
    tracing::info!(%address, "Rust pilot berjalan");
    axum::serve(listener, app).await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::normalize_kiosk_phone;

    #[test]
    fn normalizes_indonesian_local_phone_numbers() {
        assert_eq!(
            normalize_kiosk_phone(Some("(0812) 3456-7890".to_owned())).unwrap(),
            Some("6281234567890".to_owned())
        );
    }

    #[test]
    fn rejects_invalid_kiosk_phone_formats() {
        assert_eq!(
            normalize_kiosk_phone(Some("0812abc".to_owned())).unwrap_err(),
            "Format nomor HP/WhatsApp tidak valid"
        );
        assert_eq!(
            normalize_kiosk_phone(Some("081234".to_owned())).unwrap_err(),
            "Format nomor HP/WhatsApp tidak valid (gunakan 10-15 digit nomor Indonesia)"
        );
    }
}
