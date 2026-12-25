# Fuelio — Personal Vehicle Fuel Management App

A production-oriented full-stack **Personal Vehicle Fuel Management Application** built with **React Native (Expo + TypeScript)**, **FastAPI (Python)**, **MongoDB Atlas**, on-device **Google ML Kit OCR**, and **Expo SQLite** offline sync.

## Technology Stack

### Mobile Application (`mobile/`)
- React Native + Expo SDK 52 + TypeScript
- Expo Router (file-based navigation with bottom tabs)
- Zustand (state management)
- Axios (API communication with JWT interceptor)
- Expo Camera (capture-only odometer photography)
- Expo SQLite (offline pending entry storage & sync queue)
- Expo SecureStore (encrypted JWT token storage)
- Google ML Kit Text Recognition (`@react-native-ml-kit/text-recognition`) for on-device Android 9+ OCR (modular provider interface ready for Apple Vision on iOS)

### Backend (`backend/`)
- Python + FastAPI
- PyMongo (MongoDB Atlas)
- Pydantic v2 validation
- JWT authentication (`python-jose` + `passlib[bcrypt]`)
- Swagger API docs at `/docs`

### Infrastructure
- Database: MongoDB Atlas
- Backend Hosting: Render (`render.yaml` included)
- Mobile Build: Expo EAS Build (`mobile/eas.json` included)

---

## Project Structure

```text
fuelio/
├── backend/
│   ├── app/
│   │   ├── routes/          # auth, users, vehicles, fuel_entries, dashboard, reports
│   │   ├── services/        # mileage calculation service (full-to-full)
│   │   ├── config.py        # environment configuration
│   │   ├── database.py      # MongoDB connection & indexes
│   │   ├── main.py          # FastAPI entrypoint
│   │   ├── schemas.py       # Pydantic request/response schemas
│   │   ├── security.py      # password hashing & JWT dependency
│   │   └── utils.py         # ObjectId helpers & serializers
│   ├── tests/
│   │   └── test_mileage.py
│   ├── .env.example
│   └── requirements.txt
├── mobile/
│   ├── src/
│   │   ├── app/             # Expo Router screens ((auth), (tabs), add-entry, add-vehicle, scan-odometer)
│   │   ├── components/      # StatCard, MiniBarChart, EmptyState
│   │   ├── services/        # api.ts, storage.ts, sqlite.ts, ocr/
│   │   ├── store/           # authStore, vehicleStore, fuelStore
│   │   ├── theme/           # light & dark theme tokens
│   │   └── types/           # TypeScript interfaces
│   ├── .env.example
│   ├── app.json
│   ├── eas.json
│   ├── package.json
│   └── tsconfig.json
├── render.yaml
└── README.md
```

---

## Backend Setup (`backend/`)

1. Create a virtual environment and install dependencies:
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

2. Configure environment variables:
   ```powershell
   Copy-Item .env.example .env
   ```
   Edit `.env` and set your `MONGODB_URI` and a strong `JWT_SECRET_KEY`.

3. Start the FastAPI server:
   ```powershell
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
   Swagger documentation is available at `http://localhost:8000/docs`.

4. Run backend unit tests:
   ```powershell
   pytest
   ```

---

## Mobile App Setup (`mobile/`)

1. Install dependencies:
   ```powershell
   cd mobile
   npm install
   ```

2. Configure environment variables:
   ```powershell
   Copy-Item .env.example .env
   ```
   Set `EXPO_PUBLIC_API_URL` to your backend URL (use your PC's LAN IP when testing on a physical Android device, e.g., `http://192.168.1.100:8000/api/v1`).

3. Start the Expo dev server:
   ```powershell
   npx expo start
   ```

---

## Android Build (EAS Build)

Because Google ML Kit Text Recognition is a native module, test OCR using an **EAS development build** or **preview APK** on a physical Android 9+ device (no Android Studio emulator required):

```powershell
npm install -g eas-cli
eas login
cd mobile
eas build --platform android --profile preview
```

For production Play Store bundles:
```powershell
eas build --platform android --profile production
```

---

## Render Deployment

1. Push this repository to GitHub.
2. In Render, create a **Blueprint** or **Web Service** pointing to `backend/` (uses `render.yaml`).
3. Set the required environment variables (`MONGODB_URI`, `MONGODB_DB_NAME`, `JWT_SECRET_KEY`, `CORS_ORIGINS`).
4. Verify health at `https://<your-service>.onrender.com/health`.

