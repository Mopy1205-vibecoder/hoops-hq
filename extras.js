
// ===== QA Video Bot: tinitingnan ang natapos na video =====
(() => {
  $('preview').insertAdjacentHTML('afterend', '<div id="qa" class="style" style="white-space:pre-wrap" hidden></div>');
  let last = '';
  $('preview').addEventListener('loadeddata', async () => {
    const src = $('preview').src, key = $('geminiKey').value.trim(), out = $('qa');
    out.hidden = false;
    if (!key) return void (out.textContent = 'QA Bot: kailangan ng Gemini API key sa Connect tab.');
    if (src === last) return;
    last = src;
    out.textContent = '🔎 QA Bot: tinitingnan ang video...';
    try {
      const v = document.createElement('video'), c = document.createElement('canvas'), parts = [];
      v.muted = true; v.preload = 'auto';
      const once = ev => new Promise((ok, fail) => { v.addEventListener(ev, ok, { once: true }); v.onerror = () => fail(new Error('hindi mabasa ang video')); });
      const loaded = once('loadeddata'); v.src = src; await loaded;
      c.width = 360; c.height = Math.round(360 * v.videoHeight / v.videoWidth);
      for (let i = 0; i < 18; i++) {
        const seeked = once('seeked'); v.currentTime = v.duration * (i + .5) / 18; await seeked;
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        parts.push({ inline_data: { mime_type: 'image/jpeg', data: c.toDataURL('image/jpeg', .7).split(',')[1] } });
      }
      parts.push({ text: `Ikaw ang QA ng isang affiliate video. Ito ang 18 frame nang sunod-sunod. Product: "${$('productName').value}". Script:\n${$('script').value}\nSa Taglish, maikli: (1) score 1-10 ng hook, (2) mga problema sa itsura: maling product, putol o natatakpang text, blangko o pangit na eksena, hindi tugma sa script, (3) claim sa script na dapat i-verify, (4) hanggang 3 pinakamahalagang ayusin. Sabihin lang ang nakikita mo.` });
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ parts }] })
      });
      if (!res.ok) throw new Error('Gemini ' + res.status);
      const report = (await res.json()).candidates?.[0]?.content?.parts?.map(p => p.text || '').join('');
      if (!report) throw new Error('walang sagot');
      if ($('preview').src === src) out.textContent = '🔎 QA Bot\n' + report;
    } catch (e) { last = ''; out.textContent = 'QA Bot error: ' + e.message; }
  });
})();

// ===== Trend Scout + Humanizer bots =====
(() => {
  async function ask(prompt, extra = {}) {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': $('geminiKey').value.trim() },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], ...extra })
    });
    if (!res.ok) throw new Error('Gemini ' + res.status);
    return ((await res.json()).candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '').trim();
  }

  const write = researchAndWrite;
  researchAndWrite = async function (name, link, style) {
    if (!$('geminiKey').value.trim()) return write(name, link, style);
    let tone = style.tone;
    try {
      log('📡 Trend Scout: hinahanap ang mga uso...');
      const trends = await ask(`Maghanap ng mga usong hook at format ng short video sa Pilipinas sa huling 30 araw para sa produktong "${name}". Sa Taglish, hanggang 80 salita. Pattern lang, huwag kumopya ng linya. Kung walang nakita, sabihin.`, { tools: [{ google_search: {} }] });
      tone += '\nMga uso ngayon (gabay sa hook): ' + trends;
      log('📡 ' + trends);
    } catch (e) { log('Trend Scout skipped: ' + e.message); }

    const out = await write(name, link, { ...style, tone });
    try {
      log('🗣️ Humanizer: ginagawang natural ang script...');
      const text = await ask(`Ayusin ang script para tunog totoong Pilipinong nagkukuwento: pang-araw-araw na Taglish, maiikling pangungusap, may kuwit at "..." para sa natural na hinto, walang salitang pang-ad na gaya ng "game-changer". Huwag magdagdag ng claim o facts. Panatilihin ang 9 na linya at ang format na "SIGNBOARD | narration". Ibalik lang ang script.\n\n${out.script}`);
      const lines = text.split('\n').map(l => l.trim()).filter(l => l.includes('|'));
      if (lines.length === 9) out.script = lines.join('\n');
      else log('Humanizer: hindi 9 na linya, orihinal ang gagamitin.');
    } catch (e) { log('Humanizer skipped: ' + e.message); }
    return out;
  };
})();
// Auto-retry kapag busy ang Gemini
const realFetch = window.fetch;
window.fetch = async (url, options) => {
  let res = await realFetch(url, options);
  for (let i = 1; i <= 3 && String(url).includes('generativelanguage') && [429, 503].includes(res.status); i++) {
    log(`⏳ Busy ang Gemini (${res.status}), uulit... ${i}/3`);
    await new Promise(ok => setTimeout(ok, i * 15000));
    res = await realFetch(url, options);
  }
  return res;
};
