import axios from 'axios'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
})

export const getMenu = () => api.get('/menu')
export const getOrders = () => api.get('/orders')
export const createOrder = (data: unknown) => api.post('/orders', data)
export const getHealth = () => api.get('/health')
