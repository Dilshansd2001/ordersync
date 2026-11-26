const express = require('express')
const cors = require('cors')
const path = require('node:path')

const env = require('./config/env')
const adminRoutes = require('./routes/adminRoutes')
const analyticsRoutes = require('./routes/analyticsRoutes')
const chatbotRoutes = require('./routes/chatbotRoutes')
const connectDB = require('./config/db')
const authRoutes = require('./routes/authRoutes')
const customerRoutes = require('./routes/customerRoutes')
const expenseRoutes = require('./routes/expenseRoutes')
const orderRoutes = require('./routes/orderRoutes')
const productRoutes = require('./routes/productRoutes')
const settingsRoutes = require('./routes/settingsRoutes')
const syncRoutes = require('./routes/syncRoutes')
const userRoutes = require('./routes/userRoutes')
const apiRoutes = require('./routes')
const { ensureSuperAdmin } = require('./utils/bootstrapSuperAdmin')
const { errorHandler, notFound } = require('./middlewares/errorHandler')

const app = express()

// Normalize origins to prevent trailing slash mismatches
const normalizeOrigin = (value = '') => {
  const trimmed = value.trim()

  if (!trimmed) return ''

  try {
    return new URL(trimmed).origin
  } catch {
    return trimmed.replace(/\/+$/, '')
  }
}

// Allowed frontend origins
const defaultAllowedOrigins = [
  'https://ordersync.lk',
  'https://www.ordersync.lk',
  'https://ordersync-c6b.pages.dev',
  'http://localhost:5173',
  'http://localhost:5176',
  'http://localhost:3000',
]

const allowedOrigins = [
  ...new Set(
    [...defaultAllowedOrigins, ...(env.frontendUrls || [])]
      .map(normalizeOrigin)
      .filter(Boolean)
  ),
]

const localhostPattern = /^https?:\/\/localhost:\d+$/
const pagesDevPattern = /^https:\/\/(?:[a-z0-9-]+\.)+pages\.dev$/i

// CORS configuration
const corsOptions = {
  origin: (origin, callback) => {
    const normalizedOrigin = normalizeOrigin(origin)

    // Allow requests without Origin (server-to-server / health checks)
    if (!origin) return callback(null, true)

    // Allow configured origins
    if (
      allowedOrigins.includes(normalizedOrigin) ||
      localhostPattern.test(normalizedOrigin) ||
      pagesDevPattern.test(normalizedOrigin)
    ) {
      return callback(null, true)
    }

    console.warn(`[CORS] Blocked origin: ${normalizedOrigin}`)
    return callback(new Error(`CORS blocked for origin: ${normalizedOrigin}`))
  },

  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  optionsSuccessStatus: 204,
  maxAge: 86400,
}

// Enable CORS before routes to handle OPTIONS preflight requests
app.use(cors(corsOptions))

// Middleware
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))

// Health check
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to the OrderSync.lk backend.',
  })
})

app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    service: 'ordersync-backend',
    environment: env.nodeEnv,
  })
})

// API routes
app.use('/api/auth', authRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/analytics', analyticsRoutes)
app.use('/api/chatbot', chatbotRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/customers', customerRoutes)
app.use('/api/expenses', expenseRoutes)
app.use('/api/products', productRoutes)
app.use('/api/settings', settingsRoutes)
app.use('/api/sync', syncRoutes)
app.use('/api/users', userRoutes)
app.use('/api', apiRoutes)

// Error handling
app.use(notFound)
app.use(errorHandler)

// Start server
app.listen(env.port, async () => {
  await connectDB()
  await ensureSuperAdmin({
    name: env.superAdminName,
    email: env.superAdminEmail,
    password: env.superAdminPassword,
  })
  console.log(`Server running on port ${env.port}`)
})
