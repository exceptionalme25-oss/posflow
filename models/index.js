const mongoose = require('mongoose');

const agentSchema = new mongoose.Schema({
  phone: { type: String, required: true, unique: true },
  name: { type: String, default: 'Agent' },
  cashBalance:  { type: Number, default: 0 },
  bankBalance:  { type: Number, default: 0 },
  commission:   { type: Number, default: 0 },
  openingCash:  { type: Number, default: 0 },
  openingBank:  { type: Number, default: 0 },
  dayStartedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now }
});

const txSchema = new mongoose.Schema({
  agentPhone: { type: String, required: true, index: true },
  type: { type: String, required: true },
  amount:     { type: Number, default: 0 },
  commission: { type: Number, default: 0 },
  cashAfter: { type: Number },
  bankAfter: { type: Number },
  note: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});

const Agent = mongoose.model('Agent', agentSchema);
const Transaction = mongoose.model('Transaction', txSchema);

module.exports = { Agent, Transaction };