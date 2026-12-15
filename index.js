process.env.NTBA_FIX_319 = 1
const mongodbClient = require('./mongodb')
const TelegramBot = require('node-telegram-bot-api');
const qr = require('qr-image');
const fetch = require('node-fetch');

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) throw new Error('TELEGRAM_BOT_TOKEN is required');

const adminIds = new Set((process.env.TELEGRAM_ADMIN_USER_IDS || '')
    .split(',').map(id => id.trim()).filter(id => /^[1-9]\d*$/.test(id)));
if (adminIds.size === 0) throw new Error('TELEGRAM_ADMIN_USER_IDS must contain an administrator ID');

const isAdmin = from => from && adminIds.has(String(from.id));

const bot = new TelegramBot(token, {polling: true});

require('https').createServer().listen(process.env.PORT || 5001).on('request', function(req, res){
    res.end('')
});

bot.onText(/\/add (.+)/, async (msg, match) => {
    if (!isAdmin(msg.from) || msg.chat.type !== 'private') return;
        const chatId = msg.chat.id;
        const resp = match[1];
    
        let qrCode = await mongodbClient.addQrCode(resp, msg.from);
        console.log(qrCode);
        var qr_svg = qr.imageSync(`${qrCode.id}`, { type: 'png' });
        bot.sendPhoto(chatId, qr_svg);
        bot.sendMessage(chatId, `QrCode для ${resp} коинов`);
});

bot.onText(/\/minus (.+)/, async (msg, match) => {
    if (!isAdmin(msg.from) || msg.chat.type !== 'private') return;
    const chatId = msg.chat.id;
    const resp = match[1];

    let qrCode = await mongodbClient.addQrCode(`-${resp}`, msg.from);
    console.log(qrCode);
    var qr_svg = qr.imageSync(`${qrCode.id}`, { type: 'png' });
    bot.sendPhoto(chatId, qr_svg);
    bot.sendMessage(chatId, `QrCode для снятия ${resp} коинов`);
});

bot.onText(/\/echo (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const resp = match[1]; // the captured "whatever"

    bot.sendMessage(chatId, resp);
});

bot.onText(/\/start/, (msg, match) => {
    if (!isAdmin(msg.from) || msg.chat.type !== 'private') return;
    const chatId = msg.chat.id;
    
    bot.sendMessage(chatId, 'Create balance', {
        reply_markup: {
            inline_keyboard : [[
            {
                text: 'Add 5',
                callback_data: 'add 5'
            },{
                text: 'Add 10',
                callback_data: 'add 10'
            },{
                text: 'Add 15',
                callback_data: 'add 15'
            },{
                text: 'Minus 5',
                callback_data: 'minus 5'
            }
        ]]
        }
    });
});

bot.on('callback_query', async (msg) => {
    if (!isAdmin(msg.from) || !msg.message || msg.message.chat.type !== 'private') {
        return bot.answerCallbackQuery(msg.id, {text: 'Недостаточно прав'});
    }
    const chatId = msg.message.chat.id;
    const data = msg.data;
    const [type, count] = data.split(' ')
    console.log(type, count);
    let qrCode = await mongodbClient.addQrCode(type === 'minus' ? `-${count}` : count, msg.from);
    console.log(qrCode);
    var qr_svg = qr.imageSync(`${qrCode.id}`, { type: 'png' });
    bot.sendPhoto(chatId, qr_svg);
    bot.sendMessage(chatId, `You ${msg.data} coin`);
});