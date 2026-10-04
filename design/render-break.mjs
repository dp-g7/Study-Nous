// Local browser rendering and interaction audit of the real break component.
import { writeFile } from 'node:fs/promises';
const width = Number(process.argv[2] ?? 390);
const height = Number(process.argv[3] ?? 844);
const query = process.argv[4] ?? 'frame=1';
const inPhone = query.includes('phone=1');
const inApp = query.includes('app=1');
const output = process.argv[5] ?? 'design/break-render.png';
const page = await fetch('http://127.0.0.1:9333/json/new', { method: 'PUT' }).then(r => r.json());
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
let sequence = 0;
const pending = new Map();
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  if (!message.id) return;
  const request = pending.get(message.id);
  if (!request) return;
  pending.delete(message.id);
  if (message.error) request.reject(new Error(JSON.stringify(message.error)));
  else request.resolve(message.result);
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++sequence;
  pending.set(id, { resolve, reject });
  socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => {
  if (inPhone) expression = `(() => { if (!window.frames[0]) return false; const document = window.frames[0].document; const innerWidth = window.frames[0].innerWidth; const innerHeight = window.frames[0].innerHeight; return ${expression}; })()`;
  const response = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
  return response.result.value;
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
try {
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://127.0.0.1:5180/design/${inPhone ? 'study-break-phone' : inApp ? 'study-break-app' : 'study-break-preview'}.html?route=session&${query}` });
  await send('Page.bringToFront');
  if (inApp && !query.includes('source=automatic')) {
    for (let attempt = 0; attempt < 80; attempt++) {
      if (await evaluate('!!window.studyBreakReview && !!document.querySelector(".study-central-break-button")')) break;
      if (attempt === 79) throw new Error('The real app did not load.');
      await wait(100);
    }
    await evaluate('document.querySelector(".study-central-break-button").click()');
  }
  for (let attempt = 0; attempt < 80; attempt++) {
    if (await evaluate('!!document.querySelector(".study-break-video") && document.querySelector(".study-break-video").readyState >= 2')) break;
    if (attempt === 79) throw new Error('The break film did not load.');
    await wait(100);
  }
  await evaluate('document.fonts.ready.then(() => true)');
  await wait(900);
  const report = await evaluate(`(() => {
    const film = document.querySelector('.study-break-video');
    const screen = document.querySelector('.study-break-screen');
    const copy = document.querySelector('.study-break-copy');
    const controls = document.querySelector('.study-break-controls');
    const rect = element => { const r = element.getBoundingClientRect(); return { x:r.x, y:r.y, width:r.width, height:r.height, bottom:r.bottom, right:r.right }; };
    return { viewport:[innerWidth,innerHeight], screen:rect(screen), video:rect(film), copy:rect(copy), controls:rect(controls), source:film.currentSrc, dimensions:[film.videoWidth,film.videoHeight], duration:film.duration, currentTime:film.currentTime, playing:!film.paused, loop:film.loop, portalParent:screen.parentElement.tagName, dockVisibility:getComputedStyle(document.querySelector('.dock')).visibility, bodyScrollHeight:document.body.scrollHeight, message:document.querySelector('#study-break-message').textContent, state:document.querySelector('#break-preview-state') ? {...document.querySelector('#break-preview-state').dataset} : window.studyBreakReview };
  })()`);
  const [screenWidth,screenHeight] = report.viewport;
  if (report.video.width !== screenWidth || report.video.height !== screenHeight) throw new Error('The film does not fill the viewport.');
  if (report.copy.right > screenWidth + 1 || report.controls.right > screenWidth + 1 || report.controls.bottom > screenHeight + 1) throw new Error('The break UI is clipped.');
  if (report.portalParent !== 'BODY' || report.dockVisibility !== 'hidden') throw new Error('App navigation interferes with the break screen.');
  const capture = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(output, Buffer.from(capture.data, 'base64'));
  console.log(JSON.stringify(report, null, 2));
  if (query.includes('playback=1')) {
    if (!report.playing) throw new Error('The supplied film is paused instead of autoplaying.');
    const first = report.currentTime;
    await wait(1400);
    const second = await evaluate('document.querySelector("video").currentTime');
    if (second === first) throw new Error('The supplied film is not playing.');
    const nextCapture = await send('Page.captureScreenshot', { format:'png', captureBeyondViewport:false });
    await writeFile(output.replace('.png','-later.png'), Buffer.from(nextCapture.data,'base64'));
    console.log(JSON.stringify({ playback: 'PASS', first, second }));
    let previous = second;
    let wrapped = false;
    for (let attempt = 0; attempt < 70; attempt++) {
      await wait(100);
      const current = await evaluate('document.querySelector("video").currentTime');
      if (current < previous - 1) { wrapped = true; console.log(JSON.stringify({ endlessLoop:'PASS', previous, current })); break; }
      previous = current;
    }
    if (!wrapped) throw new Error('The film did not loop back to its beginning.');
  }
  if (query.includes('audit=1')) {
    const trapped = await evaluate(`(() => {
      const buttons = [...document.querySelector('.study-break-screen').querySelectorAll('button:not([disabled])')];
      buttons.at(-1).focus();
      document.dispatchEvent(new KeyboardEvent('keydown', { key:'Tab', bubbles:true, cancelable:true }));
      const forward = document.activeElement === buttons[0];
      document.dispatchEvent(new KeyboardEvent('keydown', { key:'Tab', shiftKey:true, bubbles:true, cancelable:true }));
      return forward && document.activeElement === buttons.at(-1);
    })()`);
    if (!trapped) throw new Error('Keyboard focus escaped the break screen.');
    const click = async label => {
      const clicked = await evaluate(`(() => { const button = [...document.querySelectorAll('button')].find(b => b.textContent.includes(${JSON.stringify(label)})); if (!button || button.disabled) return false; button.click(); return true; })()`);
      if (!clicked) throw new Error(`Missing enabled button: ${label}`);
      await wait(80);
    };
    const state = () => evaluate('({...document.querySelector("#break-preview-state").dataset})');
    await click('Start 5-minute break');
    if ((await state()).manualCount !== '1') throw new Error('Manual break was not counted.');
    await click('End Break');
    let current = await state();
    if (current.stage !== 'confirm' || current.returned !== 'false') throw new Error('The first End Break click skipped confirmation.');
    await click('Keep resting');
    if ((await state()).stage !== 'resting') throw new Error('Keep resting did not restore the break.');
    await click('End Break');
    await click('Yes, continue studying');
    if ((await state()).returned !== 'true') throw new Error('Confirmation did not return to studying.');
    console.log('Break start, counter, end confirmation, keep resting, confirmed return: PASS');
  }
  if (inApp) {
    const click = async label => {
      const clicked = await evaluate(`(() => { const b = [...document.querySelectorAll('.study-break-screen button')].find(b => b.textContent.includes(${JSON.stringify(label)})); if (!b || b.disabled) return false; b.click(); return true; })()`);
      if (!clicked) throw new Error(`Real app missing action: ${label}`);
      await wait(120);
    };
    const snapshot = () => evaluate(`({ focus:window.studyBreakReview.focus.status, manual:JSON.parse(localStorage.getItem('studynous:manual-break-counts:v1'))['break-review-session'], confirming:document.querySelector('#study-break-title')?.textContent.includes('Ready'), open:!!document.querySelector('.study-break-screen'), patches:window.studyBreakReview.patches.length })`);
    await click(query.includes('source=automatic') ? 'Take a 5-minute break' : 'Start 5-minute break');
    let current = await snapshot();
    if (current.focus !== 'paused' || current.manual !== (query.includes('source=automatic') ? 2 : 1)) throw new Error('The real timer did not pause or counted the wrong break source.');
    const patches = current.patches;
    await click('End Break');
    current = await snapshot();
    if (!current.confirming || current.focus !== 'paused' || current.patches !== patches) throw new Error('The real timer resumed before confirmation.');
    await click('Keep resting');
    if ((await snapshot()).focus !== 'paused') throw new Error('Keep resting resumed the timer.');
    await click('End Break');
    await click('Yes, continue studying');
    await wait(450);
    current = await snapshot();
    if (current.focus !== 'running' || current.open) throw new Error(`Confirmed return did not restore the real timer flow: ${JSON.stringify(current)}`);
    console.log(JSON.stringify({ realAppIntegration:'PASS', ...current }));
  }
  if (query.includes('limit=1')) {
    const prevented = await evaluate(`(() => { const start = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Start 5-minute break')); start.click(); return start.disabled && document.querySelector('#break-preview-state').dataset.manualCount === '2'; })()`);
    if (!prevented) throw new Error('A third manual break was not prevented.');
    console.log('Third manual break prevented: PASS');
  }
  if (query.includes('automatic=1')) {
    await evaluate(`document.querySelector('.study-break-primary').click()`);
    await wait(80);
    const current = await evaluate('({...document.querySelector("#break-preview-state").dataset})');
    if (current.stage !== 'resting' || current.manualCount !== '2') throw new Error('Automatic break consumed a manual break.');
    console.log('Automatic break works independently of manual limit: PASS');
  }
} finally {
  await send('Page.close').catch(() => undefined);
  socket.close();
}
