const express = require('express');
const router = express.Router();
const { Agent, Transaction } = require('../models');

router.get('/agent/:phone', async (req, res) => {
  try {
    const phone = decodeURIComponent(req.params.phone);
    const agent = await Agent.findOne({ phone });
    if (!agent) return res.status(404).json({ error: 'Agent not found' });
    res.json(agent);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/agent/:phone/transactions', async (req, res) => {
  try {
    const phone = decodeURIComponent(req.params.phone);
    const limit = parseInt(req.query.limit) || 50;
    const txs = await Transaction.find({ agentPhone: phone })
      .sort({ createdAt: -1 })
      .limit(limit);
    res.json(txs);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/agent/:phone/today', async (req, res) => {
  try {
    const phone = decodeURIComponent(req.params.phone);
    const agent = await Agent.findOne({ phone });
    if (!agent) return res.status(404).json({ error: 'Agent not found' });

    const start = agent.dayStartedAt || new Date(new Date().setHours(0,0,0,0));
    const txs = await Transaction.find({
      agentPhone: phone,
      createdAt: { $gte: start }
    }).sort({ createdAt: 1 });

    const cashouts = txs.filter(t => t.type === 'cashout');
    const deposits = txs.filter(t => t.type === 'deposit');

    res.json({
      agent,
      stats: {
        totalCashouts: cashouts.length,
        totalDeposits: deposits.length,
        totalTransactions: cashouts.length + deposits.length,
        totalCashoutVolume: cashouts.reduce((s, t) => s + t.amount, 0),
        totalDepositVolume: deposits.reduce((s, t) => s + t.amount, 0),
        totalCommission: agent.commission,
        cashDelta: agent.cashBalance - agent.openingCash,
        bankDelta: agent.bankBalance - agent.openingBank,
      },
      transactions: txs
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;