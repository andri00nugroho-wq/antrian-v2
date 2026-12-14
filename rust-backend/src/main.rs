use argon2::{
    Argon2, PasswordHash, PasswordHasher, PasswordVerifier,
    password_hash::{SaltString, rand_core::OsRng},
};
use axum::{
    Json, Router,
    extract::State,
    http::{HeaderMap, StatusCode},
    routing::{get, post},
};
use jsonwebtoken::{Algorithm, DecodingKey, EncodingKey, Header, Validation, decode, encode};
use serde::{Deserialize, Serialize};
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
    let claims = decode::<Claims>(
        token,
        &DecodingKey::from_secret(secret.as_bytes()),
        &Validation::new(Algorithm::HS256),
    )
    .map_err(|_| {
        (
            StatusCode::UNAUTHORIZED,
            Json(ApiError {
                detail: "Sesi tidak valid atau telah berakhir",
            }),
        )
    })?
    .claims;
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
        .with_state(AppState { db });

    let listener = tokio::net::TcpListener::bind(address).await?;
    tracing::info!(%address, "Rust pilot berjalan");
    axum::serve(listener, app).await?;
    Ok(())
}
