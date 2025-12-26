# Kocaeli Cargo Management System - Backend

FastAPI backend for the cargo routing and optimization system.

## Setup

### 1. Install Dependencies

```bash
pip install -r requirements.txt
```

### 2. Configure Database

Edit `.env` file with your MySQL credentials:

```
DATABASE_URL=mysql+pymysql://root:your_password@localhost:3306/cargo_system
```

### 3. Create Database

Run the SQL schema:

```bash
mysql -u root -p < ../database/schema.sql
```

### 4. Run the Server

```bash
python main.py
```

Or with uvicorn:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

## API Documentation

Once the server is running, visit:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Default Admin Credentials

- Username: `admin`
- Password: `admin123`

## Project Structure

```
backend/
├── app/
│   ├── routers/          # API route handlers
│   │   ├── auth.py       # Authentication endpoints
│   │   ├── stations.py   # Station management
│   │   ├── vehicles.py   # Vehicle management
│   │   ├── cargo.py      # Cargo orders
│   │   ├── routes.py     # Route optimization
│   │   ├── scenarios.py  # Scenario management
│   │   └── map_data.py   # Map and distance data
│   ├── database.py       # Database connection
│   ├── models.py         # SQLAlchemy models
│   ├── schemas.py        # Pydantic schemas
│   ├── auth.py           # Authentication utilities
│   └── optimization.py   # Route optimization algorithms
├── main.py               # FastAPI application
├── requirements.txt      # Python dependencies
└── .env                  # Environment variables
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user

### Stations (Admin)
- `GET /api/stations` - List stations
- `POST /api/stations` - Create station
- `PUT /api/stations/{id}` - Update station
- `DELETE /api/stations/{id}` - Delete station

### Vehicles (Admin)
- `GET /api/vehicles` - List vehicles
- `POST /api/vehicles` - Create vehicle
- `PUT /api/vehicles/{id}` - Update vehicle
- `DELETE /api/vehicles/{id}` - Delete vehicle

### Cargo Orders
- `GET /api/cargo` - List cargo orders
- `POST /api/cargo` - Create cargo order
- `GET /api/cargo/my-route/info` - Get user's route info

### Route Planning (Admin)
- `POST /api/routes/optimize` - Run optimization
- `GET /api/routes/plans` - List route plans
- `GET /api/routes/plans/{id}` - Get plan details
- `GET /api/routes/plans/{id}/summary` - Get plan summary

### Scenarios (Admin)
- `GET /api/scenarios` - List scenarios
- `GET /api/scenarios/predefined` - Get 4 predefined scenarios
- `POST /api/scenarios/load/{id}` - Load scenario (one-click)

### Map Data
- `GET /api/map/stations` - Get station coordinates
- `GET /api/map/distances` - Get distance matrix
- `GET /api/map/routes/{plan_id}` - Get route visualization data
