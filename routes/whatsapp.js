const express = require('express');
const router = express.Router();
const twilio = require('twilio');
const { processMessage } = require('../src/engine');

router.post('/webhook', async (req, res) => {
  const twiml = new twilio.twiml.MessagingResponse();

  try {
    const from = req.body.From;
    const body = req.body.Body?.trim();

    if (!from || !body) {
      twiml.message('❌ Invalid message received.');
      return res.type('text/xml').send(twiml.toString());
    }

    console.log(`[${new Date().toISOString()}] MSG from ${from}: "${body}"`);

    const reply = await processMessage(from, body);
    twiml.message(reply);

  } catch (err) {
    console.error('Webhook error:', err);
    twiml.message('⚠️ Something went wrong. Please try again.');
  }

  res.type('text/xml').send(twiml.toString());
});

module.exports = router;