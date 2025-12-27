import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add token to requests
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Auth API
export const authAPI = {
    login: (credentials) => api.post('/api/auth/login', credentials),
    register: (userData) => api.post('/api/auth/register', userData),
    getMe: () => api.get('/api/auth/me'),
};

// Stations API
export const stationsAPI = {
    getAll: (params) => api.get('/api/stations', { params }),
    getById: (id) => api.get(`/api/stations/${id}`),
    create: (data) => api.post('/api/stations', data),
    update: (id, data) => api.put(`/api/stations/${id}`, data),
    delete: (id) => api.delete(`/api/stations/${id}`),
};

// Vehicles API
export const vehiclesAPI = {
    getAll: (params) => api.get('/api/vehicles', { params }),
    getById: (id) => api.get(`/api/vehicles/${id}`),
    create: (data) => api.post('/api/vehicles', data),
    update: (id, data) => api.put(`/api/vehicles/${id}`, data),
    delete: (id) => api.delete(`/api/vehicles/${id}`),
};

// Cargo API
export const cargoAPI = {
    getAll: (params) => api.get('/api/cargo', { params }),
    getById: (id) => api.get(`/api/cargo/${id}`),
    create: (data) => api.post('/api/cargo', data),
    update: (id, data) => api.put(`/api/cargo/${id}`, data),
    delete: (id) => api.delete(`/api/cargo/${id}`),
    getMyRoute: () => api.get('/api/cargo/my-route/info'),
};

// Routes API
export const routesAPI = {
    optimize: (data) => api.post('/api/routes/optimize', data),
    getPlans: (params) => api.get('/api/routes/plans', { params }),
    getPlan: (id) => api.get(`/api/routes/plans/${id}`),
    getSummary: (id) => api.get(`/api/routes/plans/${id}/summary`),
};

// Scenarios API
export const scenariosAPI = {
    getAll: () => api.get('/api/scenarios'),
    getPredefined: () => api.get('/api/scenarios/predefined'),
    create: (data) => api.post('/api/scenarios', data),
    load: (id, deliveryDate) => api.post(`/api/scenarios/load/${id}`, null, {
        params: { delivery_date: deliveryDate }
    }),
    delete: (id) => api.delete(`/api/scenarios/${id}`),
};

// Map API
export const mapAPI = {
    getStations: (params) => api.get('/api/map/stations', { params }),
    getDistances: () => api.get('/api/map/distances'),
    getRoutes: (planId) => api.get(`/api/map/routes/${planId}`),
    calculateDistance: (fromLat, fromLon, toLat, toLon) =>
        api.post('/api/map/calculate-distance', null, {
            params: { from_lat: fromLat, from_lon: fromLon, to_lat: toLat, to_lon: toLon }
        }),
};

// Admin API
export const adminAPI = {
    resetCargo: () => api.delete('/api/admin/cargo/reset'),
    getParameters: () => api.get('/api/admin/parameters'),
    updateParameters: (params) => api.put('/api/admin/parameters', params),
};

export default api;
