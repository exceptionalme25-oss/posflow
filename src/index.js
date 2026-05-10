require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const cors = require('cors');

const whatsappRoute = require('../routes/whatsapp');
const apiRoute = require('../routes/api');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());

app.use('/whatsapp', whatsappRoute);
app.use('/api', apiRoute);

app.get('/', (req, res) => {
  res.json({
    service: 'POSFlow',
    status: 'running',
    version: '1.0.0',
    webhook: '/whatsapp/webhook',
    api: '/api'
  });
});

mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/posflow')
  .then(() => {
    console.log('✅ MongoDB connected');
    app.listen(PORT, () => {
      console.log(`🚀 POSFlow running on port ${PORT}`);
      console.log(`📱 Webhook: POST /whatsapp/webhook`);
    });
  })
  .catch(err => {
    console.error('❌ MongoDB connection failed:', err.message);
    process.exit(1);
  });

module.exports = app;