// 浏览器直接请求 api.fish.audio 没有 CORS 头。这里只转发当次请求，密钥来自客户端请求头，不写入服务器。
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.status(405).json({ message: '只接受 POST' });
    return;
  }
  const key = String(req.headers['x-fish-key'] || '').trim();
  if (!key) {
    res.status(401).json({ message: '缺少 Fish Audio API Key' });
    return;
  }
  const model = String(req.headers.model || 's2.1-pro-free').replace(/[^\w.+-]/g, '').slice(0, 64) || 's2.1-pro-free';
  let payload = req.body;
  if (Buffer.isBuffer(payload)) payload = payload.toString('utf8');
  if (typeof payload === 'string') {
    try { payload = JSON.parse(payload); } catch (e) { payload = null; }
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !String(payload.text || '').trim()) {
    res.status(400).json({ message: '缺少要合成的文字' });
    return;
  }
  payload.text = String(payload.text).slice(0, 10000);
  let upstream;
  try {
    upstream = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        model: model
      },
      body: JSON.stringify(payload)
    });
  } catch (e) {
    res.status(502).json({ message: '连不上 Fish Audio' });
    return;
  }
  const buf = Buffer.from(await upstream.arrayBuffer());
  res.status(upstream.status);
  res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/octet-stream');
  res.end(buf);
};
