// I-load pagkatapos ng main script: <script src="bots.js"></script>
(() => {
// ===== KWENTO BOTS: i-paste bago ang </script> sa app mo =====
const isFryer = n => /air ?fryer/i.test(n);

researchAndWrite = async function (name, link, style) {
  const key = $('geminiKey').value.trim();
  const caption = `${name}\n👉 ${link || '[Shopee Link]'}\n\n#ad May komisyon ako sa link na ito. ${$('hashtags').value}`;
  const fallback = {
    duration: '45 seconds', reason: 'Template na kuwento (walang Gemini).', caption,
    script: [`Ito si Jun. Isang ordinaryong araw na naman sa bahay.`, `Pero may isang bagay na laging nagpapahirap sa kanya.`, `Kinabukasan, ganoon na naman. Paulit-ulit.`, `Kaya napaisip si Jun. May mas madali kayang paraan?`, `Doon niya nadiskubre ang ${name}.`, `Silipin natin kung bakit ito nakakatulong sa araw-araw.`, `Ngayon, mas relax na si Jun.`, `Pati ang alaga niyang pusa, napatingin.`, `Gusto mo rin ba? Nasa link sa baba.`].join('\n')
  };
  if (!key) return fallback;
  try {
    log('✍️ Writers Room: gumagawa ng 9-eksenang kuwento...');
    const prompt = `Sumulat ng Taglish na kuwento para sa 3D cartoon video. Product at specs: "${name}". Tono: ${style.tone}.
${$('mode').value === 'promo' ? 'MODE PROMOTION: diretso at punchy, 4-8 salita kada narration, product benefit agad.' : 'MODE STORYLINE: may kuwento, emosyon at nakakatawang payoff.'} ${window.analysis || ''}
Bida si Jun at may pusa siya. EKSAKTONG 9 na linya, bawat linya ay "SIGNBOARD | narration".
Signboard: 1-3 salita. Narration: 1-2 maikling pangungusap, 8-18 salita.
Ayos ng eksena: 1 hook, 2 unang problema, 3 paglala ng problema, 4 ideya, 5 pagpapakilala sa product, 6 paano ito gumagana, 7 ginhawa, 8 nakakatawang eksena ng pusa, 9 "nasa link sa baba".
${isFryer(name) ? 'Ang nakikita sa video: eksena 1 pagpiprito ng manok, 2 tumitilamsik na mantika, 3 makunat na tirang manok, 6 mainit na hangin sa loob ng air fryer, 8 pusa at lutong manok. Itugma ang narration.' : ''}
Huwag mag-imbento ng presyo, sale, rating, history o specs. Walang numbering at walang ibang text.`;
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
    });
    if (!res.ok) throw new Error('Gemini ' + res.status);
    const text = (await res.json()).candidates?.[0]?.content?.parts?.[0]?.text || '';
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.includes('|'));
    if (lines.length !== 9) throw new Error('hindi 9 na linya');
    return { duration: '45-60 seconds', reason: '9 eksena, kuwento muna bago product.', caption, script: lines.join('\n') };
  } catch (e) { log('Writer fallback: ' + e.message); return fallback; }
};

// Ina-upload ang product photo (square crop) sa repo para magamit ng renderer
async function uploadPhoto(repo, headers, file) {
  const img = await createImageBitmap(file), side = Math.min(img.width, img.height);
  const c = document.createElement('canvas'); c.width = c.height = 800;
  c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 800, 800);
  const url = `https://api.github.com/repos/${repo}/contents/kwento/product.jpg`;
  const old = await fetch(url, { headers, cache: 'no-store' });
  const sha = old.ok ? (await old.json()).sha : undefined;
  const put = await fetch(url, { method: 'PUT', headers, body: JSON.stringify({ message: 'product photo', content: c.toDataURL('image/jpeg', .9).split(',')[1], sha }) });
  if (!put.ok) throw new Error('Hindi ma-upload ang photo (' + put.status + '). Kailangan ng Contents: Read and write ang token.');
}

$('render').onclick = async () => {
  const user = $('ghUser').value.trim(), token = $('ghToken').value.trim();
  const name = $('productName').value.trim(), script = $('script').value.trim(), file = $('media').files[0];
  if (!user || !token) return alert('Ilagay ang GitHub username at token sa Connect tab.');
  if (!name || script.split('\n').filter(l => l.trim()).length !== 9) return alert('Kailangan ng product name at eksaktong 9 na linya ng script.');
  if (!isFryer(name) && !file?.type.startsWith('image/')) return alert('Pumili muna ng product PHOTO sa Mission tab.');
  const repo = encodeURIComponent(user) + '/nbaworkers';
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };
  $('render').disabled = true; squads([2], true);
  try {
    if (!isFryer(name)) { log('📸 Ina-upload ang product photo...'); await uploadPhoto(repo, headers, file); }
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/render-affiliate.yml/dispatches`, {
      method: 'POST', headers, body: JSON.stringify({ ref: 'main', inputs: { product_name: name, script_text: script, job_id: (window.jobId = 'job' + Date.now()) } })
    });
    if (!res.ok) throw new Error((await res.json()).message || res.status);
    log('✅ Nagsimula na ang render sa GitHub.');
    $('actions').href = 'https://github.com/' + repo + '/actions'; $('actions').hidden = false;
    localStorage.setItem('kwentoJob', window.jobId); waitForPreview(repo, headers, window.jobId);
  } catch (e) { log('❌ ' + e.message); alert(e.message); }
  $('render').disabled = false; squads([2], false);
};

document.head.insertAdjacentHTML('beforeend', '<style>.btn[hidden]{display:none}</style>');

// ===== Mode switch =====
$('styleSel').insertAdjacentHTML('afterend', '<label>Mode</label><select id="mode"><option value="story">📖 Storyline</option><option value="promo">⚡ Promotion (maikli)</option></select>');

// ===== Product Analyzer Bot: tinitingnan ang photo =====
const writeStory = researchAndWrite;
researchAndWrite = async function (name, link, style) {
  window.analysis = '';
  const key = $('geminiKey').value.trim(), file = $('media').files[0];
  if (key && file?.type.startsWith('image/')) try {
    log('🔍 Analyzer: tinitingnan ang product photo...');
    const data = await new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = fail; r.readAsDataURL(file); });
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ parts: [{ inline_data: { mime_type: file.type, data } }, { text: `Product: ${name}. Sa 3 maikling linya: nakikitang features, target buyer, at tono. Huwag manghula ng specs o presyo.` }] }] })
    });
    if (!res.ok) throw new Error('Gemini ' + res.status);
    window.analysis = 'Analysis: ' + ((await res.json()).candidates?.[0]?.content?.parts?.[0]?.text || '');
    log('📊 ' + window.analysis);
  } catch (e) { log('Analyzer skipped: ' + e.message); }
  return writeStory(name, link, style);
};

// ===== Gate 2: preview sa app, tapos approve =====
$('render').insertAdjacentHTML('afterend', '<video id="preview" controls playsinline hidden style="width:100%;border-radius:8px"></video><button class="btn" id="approve" hidden>✅ APPROVE &amp; POST SA FACEBOOK</button>');

async function waitForPreview(repo, headers, id) {
  log('⏳ Hinihintay ang preview...');
  for (let i = 0; i < 120; i++) {
    const res = await fetch(`https://api.github.com/repos/${repo}/contents/final.mp4?ref=preview-${id}`, { headers: { ...headers, Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' }).catch(() => null);
    if (res?.ok) {
      $('preview').src = URL.createObjectURL(new Blob([await res.arrayBuffer()], { type: 'video/mp4' }));
      $('preview').hidden = $('approve').hidden = false;
      $('approve').disabled = false; window.jobId = id;
      return log('🎬 Ready na ang preview sa Approval tab.');
    }
    await sleep(15000);
  }
  log('Walang preview pagkalipas ng 30 min. Tingnan ang GitHub Actions.');
}

$('approve').onclick = async () => {
  if (!confirm('I-post na sa Facebook Page?')) return;
  const repo = encodeURIComponent($('ghUser').value.trim()) + '/nbaworkers';
  $('approve').disabled = true;
  const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/post-affiliate.yml/dispatches`, {
    method: 'POST', headers: { Authorization: 'Bearer ' + $('ghToken').value.trim(), Accept: 'application/vnd.github+json' },
    body: JSON.stringify({ ref: 'main', inputs: { job_id: window.jobId, caption: $('caption').value } })
  });
  if (res.ok) { localStorage.removeItem('kwentoJob'); log('📤 Posting Bot started. Tingnan ang Actions para sa resulta.'); }
  else { $('approve').disabled = false; alert('Hindi nasimulan ang posting: ' + res.status); }
};

// Ituloy ang paghihintay kahit na-refresh ang app
const pending = localStorage.getItem('kwentoJob');
if (pending && $('ghToken').value) waitForPreview(encodeURIComponent($('ghUser').value) + '/nbaworkers', { Authorization: 'Bearer ' + $('ghToken').value }, pending);
})();
