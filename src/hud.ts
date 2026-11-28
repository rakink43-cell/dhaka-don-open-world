import './style.css';

const style = document.createElement('style');
style.textContent = `
.dd-world-clock,.dd-vehicle-panel,.dd-mission-toast{position:absolute;z-index:9;color:#f4f5ef;background:linear-gradient(120deg,#0a151de8,#172831d9);border:1px solid #ffffff35;box-shadow:0 6px 24px #0007;backdrop-filter:blur(9px);font-family:Inter,system-ui,sans-serif;pointer-events:none;text-shadow:0 1px 3px #000}
.dd-world-clock{top:112px;right:28px;min-width:132px;padding:10px 13px;text-align:right;border-right:3px solid #e6b34b}
.dd-world-clock strong{display:block;font:800 25px 'Barlow Condensed',sans-serif;letter-spacing:1px}
.dd-world-clock span{font-size:8px;letter-spacing:1.6px;color:#d6b15d;font-weight:800}
.dd-vehicle-panel{left:28px;bottom:104px;min-width:190px;padding:11px 14px;border-left:3px solid #e6b34b}
.dd-vehicle-panel .dd-label{font-size:8px;letter-spacing:1.7px;color:#d6b15d;font-weight:800}
.dd-vehicle-row{display:flex;align-items:baseline;gap:8px;margin-top:3px}
.dd-vehicle-row strong{font:800 27px 'Barlow Condensed',sans-serif}
.dd-vehicle-row span{font-size:9px;color:#aebdc0}
.dd-vehicle-meta{display:flex;justify-content:space-between;margin-top:5px;padding-top:6px;border-top:1px solid #ffffff20;font-size:9px;color:#c3d0d3;letter-spacing:.7px}
.dd-mission-toast{left:50%;top:90px;transform:translateX(-50%);width:min(330px,calc(100% - 32px));padding:12px 15px;border-left:3px solid #e6b34b;opacity:0;transition:opacity .22s,top .22s}
.dd-mission-toast.visible{opacity:1;top:102px}
.dd-mission-toast small{display:block;color:#e6b34b;font-size:8px;font-weight:800;letter-spacing:2px;margin-bottom:4px}
.dd-mission-toast strong{font-size:12px;letter-spacing:.3px}
@media(max-width:900px){.dd-world-clock{top:58px;right:14px;min-width:100px;padding:7px 9px}.dd-world-clock strong{font-size:19px}.dd-world-clock span{font-size:7px}.dd-vehicle-panel{left:50%;transform:translateX(-50%);bottom:76px;min-width:150px;padding:7px 10px;text-align:center}.dd-vehicle-row{justify-content:center}.dd-vehicle-row strong{font-size:21px}.dd-vehicle-meta{font-size:8px}.dd-mission-toast{top:60px;width:min(270px,calc(100% - 28px));padding:8px 11px}.dd-mission-toast.visible{top:68px}.dd-mission-toast strong{font-size:10px}}
@media(max-width:900px) and (orientation:portrait){.dd-world-clock,.dd-vehicle-panel,.dd-mission-toast{display:none}}
@media(max-width:700px) and (orientation:landscape){.dd-world-clock{top:52px;right:12px}.dd-vehicle-panel{left:50%;bottom:68px}.dd-mission-toast{top:49px}.dd-mission-toast.visible{top:56px}}
`;
document.head.appendChild(style);

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('DHAKA-DON app root not found');

const clockPanel = document.createElement('aside');
clockPanel.className = 'dd-world-clock';
clockPanel.innerHTML = '<strong id="dd-time">08:00</strong><span id="dd-period">DAY · DHANMONDI</span>';
app.appendChild(clockPanel);

const vehiclePanel = document.createElement('aside');
vehiclePanel.className = 'dd-vehicle-panel';
vehiclePanel.innerHTML = '<div class="dd-label" id="dd-vehicle-state">VEHICLE STATUS</div><div class="dd-vehicle-row"><strong id="dd-speed">000</strong><span>KM/H</span></div><div class="dd-vehicle-meta"><span id="dd-gear">GEAR N</span><span id="dd-engine">ENGINE IDLE</span></div>';
app.appendChild(vehiclePanel);

const missionToast = document.createElement('aside');
missionToast.className = 'dd-mission-toast';
missionToast.setAttribute('role', 'status');
missionToast.setAttribute('aria-live', 'polite');
missionToast.innerHTML = '<small>NEW OBJECTIVE</small><strong id="dd-mission-text">Explore the streets of Dhanmondi</strong>';
app.appendChild(missionToast);

const startButton = document.querySelector<HTMLButtonElement>('#start-button');
const speedSource = document.querySelector<HTMLElement>('#speed');
const vehicleButton = document.querySelector<HTMLButtonElement>('[data-action="toggle"]');
const timeLabel = clockPanel.querySelector<HTMLElement>('#dd-time')!;
const periodLabel = clockPanel.querySelector<HTMLElement>('#dd-period')!;
const vehicleState = vehiclePanel.querySelector<HTMLElement>('#dd-vehicle-state')!;
const vehicleSpeed = vehiclePanel.querySelector<HTMLElement>('#dd-speed')!;
const gearLabel = vehiclePanel.querySelector<HTMLElement>('#dd-gear')!;
const engineLabel = vehiclePanel.querySelector<HTMLElement>('#dd-engine')!;
const missionText = missionToast.querySelector<HTMLElement>('#dd-mission-text')!;

let gameHours = 8;
let gameMinute = 0;
let lastVehicleMode = '';
let toastTimer = 0;

window.addEventListener('dd:world-time', (event) => {
  const detail = (event as CustomEvent<{ hours?: number; minutes?: number }>).detail;
  gameHours = Math.max(0, Math.min(23, Number(detail?.hours) || 0));
  gameMinute = Math.max(0, Math.min(59, Number(detail?.minutes) || 0));
});

function notifyObjective(message: string, heading = 'OBJECTIVE UPDATE') {
  missionToast.querySelector('small')!.textContent = heading;
  missionText.textContent = message;
  missionToast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => missionToast.classList.remove('visible'), 4200);
}

let walletBalance = 2450;
const cashValue = document.querySelector<HTMLElement>('#cash-value');
const formatMoney = (amount: number) => `৳ ${Math.round(amount).toLocaleString('en-IN')}`;
if (cashValue) cashValue.textContent = formatMoney(walletBalance);

window.addEventListener('dd:mission-start', (event) => {
  const detail = (event as CustomEvent<{ title?: string; reward?: number }>).detail;
  notifyObjective(`${detail?.title ?? 'Reach the checkpoint'} · Reward ${formatMoney(detail?.reward ?? 0)}`, 'MISSION STARTED');
});

window.addEventListener('dd:mission-complete', (event) => {
  const detail = (event as CustomEvent<{ title?: string; reward?: number }>).detail;
  const reward = Math.max(0, Number(detail?.reward) || 0);
  walletBalance += reward;
  if (cashValue) cashValue.textContent = formatMoney(walletBalance);
  notifyObjective(`${detail?.title ?? 'Checkpoint reached'} · ${formatMoney(reward)} added to wallet`, 'MISSION COMPLETE');
});

function updateHud() {
  const hours = gameHours;
  const minutes = gameMinute;
  const isNight = hours < 6 || hours >= 19;
  timeLabel.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  periodLabel.textContent = `${isNight ? 'NIGHT' : hours < 12 ? 'DAY' : 'EVENING'} · DHANMONDI`;

  const rawSpeed = speedSource?.textContent?.trim() ?? '000';
  const walking = rawSpeed === 'WALK';
  const speed = walking ? 0 : Number.parseInt(rawSpeed, 10) || 0;
  const mode = walking || vehicleButton?.textContent?.trim() === 'CAR' || vehicleButton?.textContent?.trim() === 'ENTER'
    ? 'ON FOOT'
    : 'IN VEHICLE';
  vehicleState.textContent = mode;
  vehicleSpeed.textContent = walking ? 'WALK' : String(speed).padStart(3, '0');
  gearLabel.textContent = walking ? 'MODE WALK' : `GEAR ${speed > 1 ? 'D' : 'N'}`;
  engineLabel.textContent = walking ? 'ON FOOT' : speed > 0 ? 'ENGINE ON' : 'ENGINE IDLE';

  if (mode !== lastVehicleMode && lastVehicleMode) {
    notifyObjective(mode === 'ON FOOT' ? 'On foot: explore nearby streets' : 'Vehicle ready: continue exploring Dhanmondi');
  }
  lastVehicleMode = mode;
  requestAnimationFrame(updateHud);
}
requestAnimationFrame(updateHud);
