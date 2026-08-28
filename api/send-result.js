const axios = require('axios');
const FormData = require('form-data');
const multiparty = require('multiparty');

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const form = new multiparty.Form();

  form.parse(req, async (err, fields, files) => {
    if (err) {
      return res.status(500).json({ success: false, error: "Formani o'qishda xatolik yuz berdi" });
    }

    try {
      const chatId = fields.chat_id ? fields.chat_id[0] : null;
      const photoFile = files.photo ? files.photo[0] : null;

      if (!chatId || !photoFile) {
        return res.status(400).json({ success: false, error: "chat_id yoki rasm fayli topilmadi" });
      }

      const BOT_TOKEN = process.env.BOT_TOKEN;
      if (!BOT_TOKEN) {
        return res.status(500).json({ success: false, error: "Serverda BOT_TOKEN o'rnatilmagan!" });
      }

      const fs = require('fs');
      const formData = new FormData();
      formData.append('chat_id', chatId);
      formData.append('photo', fs.createReadStream(photoFile.path), { filename: 'result.png' });
      formData.append('caption', '🎓 **Exam Assistant** - Sizning real imtihon natijangiz!');
      formData.append('parse_mode', 'Markdown');

      const tgRes = await axios.post(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, formData, {
        headers: formData.getHeaders(),
      });

      if (tgRes.data && tgRes.data.ok) {
        return res.status(200).json({ success: true, message: "Natija botga yuborildi!" });
      } else {
        return res.status(500).json({ success: false, error: tgRes.data.description });
      }
    } catch (error) {
      return res.status(500).json({ success: false, error: error.message });
    }
  });
}
