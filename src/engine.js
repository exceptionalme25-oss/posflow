const { Agent, Transaction } = require('../models');

const fmt = (n) => `₦${Number(n).toLocaleString('en-NG')}`;

async function getOrCreateAgent(phone) {
  let agent = await Agent.findOne({ phone });
  if (!agent) {
    agent = await Agent.create({ phone });
  }
  return agent;
}

async function logTx(agent, type, amount, commission, note = '') {
  await Transaction.create({
    agentPhone: agent.phone,
    type,
    amount,
    commission,
    cashAfter: agent.cashBalance,
    bankAfter: agent.bankBalance,
    note
  });
}

function parseCommand(text) {
  const raw = text.trim().toLowerCase();
  const parts = raw.split(/\s+/);
  const cmd = parts[0];
  const nums = parts.slice(1).map(Number).filter(n => !isNaN(n));

  if (['start', 'begin', 'open'].includes(cmd)) {
    return { action: 'start', cash: nums[0] || 0, bank: nums[1] || 0 };
  }
  if (['c', 'cashout', 'cash'].includes(cmd)) {
    return { action: 'cashout', amount: nums[0] || 0, commission: nums[1] || 0 };
  }
  if (['d', 'deposit', 'dep'].includes(cmd)) {
    return { action: 'deposit', amount: nums[0] || 0, commission: nums[1] || 0 };
  }
  if (cmd === 'float+' || cmd === 'floatin') {
    return { action: 'float_in', amount: nums[0] || 0 };
  }
  if (cmd === 'float-' || cmd === 'floatout') {
    return { action: 'float_out', amount: nums[0] || 0 };
  }
  if (cmd === 'float') {
    return { action: 'float_in', amount: nums[0] || 0 };
  }
  if (['topup', 'bank+', 'bankin'].includes(cmd)) {
    return { action: 'bank_in', amount: nums[0] || 0 };
  }
  if (['withdraw', 'bank-', 'bankout'].includes(cmd)) {
    return { action: 'bank_out', amount: nums[0] || 0 };
  }
  if (['balance', 'bal', 'b'].includes(cmd)) {
    return { action: 'balance' };
  }
  if (['summary', 'sum', 's', 'end'].includes(cmd)) {
    return { action: 'summary' };
  }
  if (['help', '?', 'hi', 'hello'].includes(cmd)) {
    return { action: 'help' };
  }
  return { action: 'unknown', raw: text };
}

async function handleStart(agent, cash, bank) {
  agent.cashBalance  = cash;
  agent.bankBalance  = bank;
  agent.commission   = 0;
  agent.openingCash  = cash;
  agent.openingBank  = bank;
  agent.dayStartedAt = new Date();
  await agent.save();
  await logTx(agent, 'start_day', 0, 0, `Cash: ${cash}, Bank: ${bank}`);
  return [`✅ *Day started!*`, ``, `💵 Cash: ${fmt(cash)}`, `🏦 Bank: ${fmt(bank)}`, ``, `Ready. Type *help* for commands.`].join('\n');
}

async function handleCashout(agent, amount, commission) {
  if (agent.cashBalance < amount) {
    return `⚠️ Not enough cash!\nYou have ${fmt(agent.cashBalance)} but need ${fmt(amount)}.`;
  }
  agent.cashBalance -= amount;
  agent.bankBalance += amount;
  agent.commission  += commission;
  await agent.save();
  await logTx(agent, 'cashout', amount, commission);
  return [`✅ *Cashout done*`, ``, `📤 Gave out: ${fmt(amount)}`, `💰 Commission: ${fmt(commission)}`, ``, `💵 Cash now: ${fmt(agent.cashBalance)}`, `🏦 Bank now: ${fmt(agent.bankBalance)}`].join('\n');
}

async function handleDeposit(agent, amount, commission) {
  if (agent.bankBalance < amount) {
    return `⚠️ Not enough bank balance!\nYou have ${fmt(agent.bankBalance)} but need ${fmt(amount)}.`;
  }
  agent.cashBalance += amount;
  agent.bankBalance -= amount;
  agent.commission  += commission;
  await agent.save();
  await logTx(agent, 'deposit', amount, commission);
  return [`✅ *Deposit done*`, ``, `📥 Received: ${fmt(amount)}`, `💰 Commission: ${fmt(commission)}`, ``, `💵 Cash now: ${fmt(agent.cashBalance)}`, `🏦 Bank now: ${fmt(agent.bankBalance)}`].join('\n');
}

async function handleFloatIn(agent, amount) {
  agent.cashBalance += amount;
  await agent.save();
  await logTx(agent, 'float_in', amount, 0);
  return [`✅ *Float added*`, ``, `➕ Added: ${fmt(amount)}`, `💵 Cash now: ${fmt(agent.cashBalance)}`].join('\n');
}

async function handleFloatOut(agent, amount) {
  if (agent.cashBalance < amount) {
    return `⚠️ Not enough cash to remove ${fmt(amount)}.\nCash: ${fmt(agent.cashBalance)}`;
  }
  agent.cashBalance -= amount;
  await agent.save();
  await logTx(agent, 'float_out', amount, 0);
  return [`✅ *Float removed*`, ``, `➖ Removed: ${fmt(amount)}`, `💵 Cash now: ${fmt(agent.cashBalance)}`].join('\n');
}

async function handleBankIn(agent, amount) {
  agent.bankBalance += amount;
  await agent.save();
  await logTx(agent, 'bank_in', amount, 0);
  return [`✅ *Bank topped up*`, ``, `➕ Added: ${fmt(amount)}`, `🏦 Bank now: ${fmt(agent.bankBalance)}`].join('\n');
}

async function handleBankOut(agent, amount) {
  if (agent.bankBalance < amount) {
    return `⚠️ Not enough bank balance!\nYou have ${fmt(agent.bankBalance)} but need ${fmt(amount)}.`;
  }
  agent.bankBalance -= amount;
  await agent.save();
  await logTx(agent, 'bank_out', amount, 0);
  return [`✅ *Bank withdrawal done*`, ``, `➖ Removed: ${fmt(amount)}`, `🏦 Bank now: ${fmt(agent.bankBalance)}`].join('\n');
}

async function handleBalance(agent) {
  const total = agent.cashBalance + agent.bankBalance;
  return [`📊 *Your Balances*`, ``, `💵 Cash:       ${fmt(agent.cashBalance)}`, `🏦 Bank:       ${fmt(agent.bankBalance)}`, `💰 Commission: ${fmt(agent.commission)}`, ``, `🔢 Total float: ${fmt(total)}`].join('\n');
}

async function handleSummary(agent) {
  const cashDelta = agent.cashBalance - agent.openingCash;
  const bankDelta = agent.bankBalance - agent.openingBank;
  const todayStart = agent.dayStartedAt || new Date(new Date().setHours(0,0,0,0));
  const txs = await Transaction.countDocuments({
    agentPhone: agent.phone,
    createdAt: { $gte: todayStart },
    type: { $in: ['cashout', 'deposit'] }
  });
  return [`📋 *End of Day Summary*`, ``, `*Transactions:* ${txs}`, ``, `*Opening Balances:*`, `  💵 Cash: ${fmt(agent.openingCash)}`, `  🏦 Bank: ${fmt(agent.openingBank)}`, ``, `*Closing Balances:*`, `  💵 Cash: ${fmt(agent.cashBalance)} (${cashDelta >= 0 ? '+' : ''}${fmt(cashDelta)})`, `  🏦 Bank: ${fmt(agent.bankBalance)} (${bankDelta >= 0 ? '+' : ''}${fmt(bankDelta)})`, ``, `💰 *Total Commission: ${fmt(agent.commission)}*`, ``, `✅ Reconciled. Good work today!`].join('\n');
}

function handleHelp() {
  return [
    `👋 *TrackGates Commands*`,
    ``,
    `*Start Day:*`,
    `  \`start 5000 20000\``,
    `  (cash, bank)`,
    ``,
    `*Cashout* (give cash, receive bank):`,
    `  \`c 5000 100\``,
    ``,
    `*Deposit* (receive cash, send bank):`,
    `  \`d 5000 100\``,
    ``,
    `*Cash Float:*`,
    `  \`float+ 10000\` → add cash`,
    `  \`float- 5000\`  → remove cash`,
    ``,
    `*Bank Float:*`,
    `  \`topup 20000\`   → add to bank`,
    `  \`withdraw 10000\` → remove from bank`,
    ``,
    `*Check Balance:*  \`b\``,
    `*Summary:*        \`s\``
  ].join('\n');
}

async function processMessage(phone, text) {
  const agent = await getOrCreateAgent(phone);
  const cmd = parseCommand(text);

  switch (cmd.action) {
    case 'start':     return handleStart(agent, cmd.cash, cmd.bank);
    case 'cashout':   return handleCashout(agent, cmd.amount, cmd.commission);
    case 'deposit':   return handleDeposit(agent, cmd.amount, cmd.commission);
    case 'float_in':  return handleFloatIn(agent, cmd.amount);
    case 'float_out': return handleFloatOut(agent, cmd.amount);
    case 'bank_in':   return handleBankIn(agent, cmd.amount);
    case 'bank_out':  return handleBankOut(agent, cmd.amount);
    case 'balance':   return handleBalance(agent);
    case 'summary':   return handleSummary(agent);
    case 'help':      return handleHelp();
    default:
      return `❓ I didn't get that.\nType *help* to see commands.\n\n_You said: "${cmd.raw}"_`;
  }
}

module.exports = { processMessage, parseCommand };