import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// --- Setup Scene, Camera, Renderer ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030318);
scene.fog = new THREE.FogExp2(0x030318, 0.00025);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 2000);
camera.position.set(0, 1.5, 13);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// --- Controls (allow very close zoom to see terrain bumps) ---
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.rotateSpeed = 0.8;
controls.zoomSpeed = 1.5;
controls.enableZoom = true;
controls.enablePan = false;
controls.target.set(0, 0, 0);
controls.minDistance = 3.0;   // get very close – mountains become obvious
controls.maxDistance = 20;

// --- Lighting ---
const ambientLight = new THREE.AmbientLight(0x404060, 0.6);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xfff5e6, 1.3);
sunLight.position.set(10, 20, 5);
sunLight.castShadow = true;
scene.add(sunLight);

const fillLight = new THREE.PointLight(0x4466cc, 0.4);
fillLight.position.set(0, -3, 0);
scene.add(fillLight);

const rimLight = new THREE.PointLight(0xffaa66, 0.5);
rimLight.position.set(-5, 5, -8);
scene.add(rimLight);

const warmFill = new THREE.PointLight(0xffaa66, 0.35);
warmFill.position.set(6, 3, 4);
scene.add(warmFill);

// --- Starfield ---
const starGeo = new THREE.BufferGeometry();
const starCount = 3000;
const starPos = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
    const r = 400 + Math.random() * 450;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPos[i*3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i*3+1] = r * Math.sin(phi) * Math.sin(theta);
    starPos[i*3+2] = r * Math.cos(phi);
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.3, transparent: true, blending: THREE.AdditiveBlending });
scene.add(new THREE.Points(starGeo, starMat));

// --- Earth Parameters ---
const earthRadius = 5.0;
const aircraftAltitude = 0.145;
const aircraftRadius = earthRadius + aircraftAltitude;

// --- CREATE A VISIBLE DISPLACEMENT MAP (procedural heightmap with sharp ridges) ---
const canvas = document.createElement('canvas');
canvas.width = 1024;
canvas.height = 512;
const ctx = canvas.getContext('2d');

// Base medium gray (0.5 height)
ctx.fillStyle = '#808080';
ctx.fillRect(0, 0, canvas.width, canvas.height);

// Draw bright mountain ridges (high displacement = white)
// Simulate Himalayas (high brightness)
ctx.beginPath();
const himalayasX = (180 + 85) / 360 * canvas.width;   // ~85°E
const himalayasY = (90 - 30) / 180 * canvas.height;   // 30°N
ctx.moveTo(himalayasX, himalayasY);
ctx.lineTo(himalayasX + 60, himalayasY - 25);
ctx.lineTo(himalayasX + 95, himalayasY - 10);
ctx.fillStyle = '#ffffff';
ctx.fill();

// Andes
ctx.beginPath();
const andesX = (180 - 70) / 360 * canvas.width;   // 70°W
const andesY = (90 + 20) / 180 * canvas.height;   // 20°S
ctx.moveTo(andesX, andesY);
ctx.lineTo(andesX - 40, andesY + 80);
ctx.lineTo(andesX + 20, andesY + 110);
ctx.fillStyle = '#eeeeee';
ctx.fill();

// Rockies
ctx.beginPath();
const rockiesX = (180 - 105) / 360 * canvas.width; // 105°W
const rockiesY = (90 + 40) / 180 * canvas.height;  // 40°N
ctx.moveTo(rockiesX, rockiesY);
ctx.lineTo(rockiesX - 30, rockiesY - 60);
ctx.lineTo(rockiesX + 50, rockiesY - 80);
ctx.fillStyle = '#dddddd';
ctx.fill();

// Add random high peaks (white dots)
for (let i = 0; i < 8000; i++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const bright = 180 + Math.random() * 75;
    ctx.fillStyle = `rgb(${bright}, ${bright}, ${bright})`;
    ctx.fillRect(x, y, 2, 2);
}

const displacementMap = new THREE.CanvasTexture(canvas);
displacementMap.wrapS = THREE.RepeatWrapping;
displacementMap.wrapT = THREE.ClampToEdgeWrapping;

// --- Load Earth Textures ---
const textureLoader = new THREE.TextureLoader();
const earthMap = textureLoader.load('https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg');
const earthSpecularMap = textureLoader.load('https://threejs.org/examples/textures/planets/earth_specular_2048.jpg');
const earthNormalMap = textureLoader.load('https://threejs.org/examples/textures/planets/earth_normal_2048.jpg');
const cloudMap = textureLoader.load('https://threejs.org/examples/textures/planets/earth_clouds_1024.png');

// --- Earth Mesh with Terrain Displacement ---
const earthGeometry = new THREE.SphereGeometry(earthRadius, 256, 256);
const earthMaterial = new THREE.MeshPhongMaterial({
    map: earthMap,
    specularMap: earthSpecularMap,
    specular: new THREE.Color('grey'),
    shininess: 8,
    normalMap: earthNormalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    displacementMap: displacementMap,
    displacementScale: 0.18,      // pronounced mountains
    displacementBias: -0.02
});
const earthMesh = new THREE.Mesh(earthGeometry, earthMaterial);
scene.add(earthMesh);

// --- Cloud Layer ---
const cloudMaterial = new THREE.MeshPhongMaterial({
    map: cloudMap,
    transparent: true,
    opacity: 0.08,
    blending: THREE.AdditiveBlending
});
const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(earthRadius + 0.025, 256, 256), cloudMaterial);
scene.add(cloudMesh);

// --- Atmosphere Glow ---
const atmosphereMat = new THREE.MeshPhongMaterial({
    color: 0x88aaff,
    transparent: true,
    opacity: 0.06,
    side: THREE.BackSide
});
const atmosphereGlow = new THREE.Mesh(new THREE.SphereGeometry(earthRadius + 0.09, 128, 128), atmosphereMat);
scene.add(atmosphereGlow);

// --- Helper: Lat/Lon to Vector3 ---
function latLonToVector(latDeg, lonDeg, radius) {
    const latRad = latDeg * Math.PI / 180;
    const lonRad = lonDeg * Math.PI / 180;
    const x = radius * Math.cos(latRad) * Math.cos(lonRad);
    const y = radius * Math.sin(latRad);
    const z = radius * Math.cos(latRad) * Math.sin(lonRad);
    return new THREE.Vector3(x, y, z);
}

// --- Detailed Aircraft Model ---
function createAircraftModel(color = 0xff4433, accentColor = 0xffaa77) {
    const group = new THREE.Group();
    
    const bodyGeo = new THREE.BoxGeometry(0.32, 0.18, 0.55);
    const bodyMat = new THREE.MeshStandardMaterial({ color, metalness: 0.7, roughness: 0.3 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    group.add(body);
    
    const cockpitGeo = new THREE.SphereGeometry(0.09, 16, 16);
    const cockpitMat = new THREE.MeshStandardMaterial({ color: 0x88aaff, metalness: 0.9 });
    const cockpit = new THREE.Mesh(cockpitGeo, cockpitMat);
    cockpit.position.set(0, 0.07, 0.22);
    group.add(cockpit);
    
    const wingGeo = new THREE.BoxGeometry(0.65, 0.05, 0.22);
    const wingMat = new THREE.MeshStandardMaterial({ color, metalness: 0.65 });
    const wings = new THREE.Mesh(wingGeo, wingMat);
    wings.position.set(0, 0.02, -0.05);
    group.add(wings);
    
    const tailGeo = new THREE.ConeGeometry(0.12, 0.2, 8);
    const tailMat = new THREE.MeshStandardMaterial({ color: accentColor });
    const tail = new THREE.Mesh(tailGeo, tailMat);
    tail.position.set(0, 0.11, -0.28);
    group.add(tail);
    
    const wingtipGeo = new THREE.BoxGeometry(0.08, 0.12, 0.08);
    const tipMat = new THREE.MeshStandardMaterial({ color: 0xdd8866 });
    const leftTip = new THREE.Mesh(wingtipGeo, tipMat);
    leftTip.position.set(-0.36, 0.04, -0.05);
    const rightTip = new THREE.Mesh(wingtipGeo, tipMat);
    rightTip.position.set(0.36, 0.04, -0.05);
    group.add(leftTip, rightTip);
    
    const engineGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.22, 8);
    const engineMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.85 });
    const leftEngine = new THREE.Mesh(engineGeo, engineMat);
    leftEngine.position.set(-0.24, -0.05, -0.02);
    const rightEngine = new THREE.Mesh(engineGeo, engineMat);
    rightEngine.position.set(0.24, -0.05, -0.02);
    group.add(leftEngine, rightEngine);
    
    return group;
}

// --- Flight Routes (9 global connections) ---
const routes = [
    { start: { lat: 40.7128, lon: -74.0060 }, end: { lat: 51.5074, lon: -0.1278 }, speed: 0.22, color: 0xff5533 },
    { start: { lat: 35.6895, lon: 139.6917 }, end: { lat: 37.7749, lon: -122.4194 }, speed: 0.28, color: 0x55aaff },
    { start: { lat: -33.8688, lon: 151.2093 }, end: { lat: 1.3521, lon: 103.8198 }, speed: 0.26, color: 0x88dd55 },
    { start: { lat: -33.9249, lon: 18.4241 }, end: { lat: -22.9068, lon: -43.1729 }, speed: 0.24, color: 0xffaa66 },
    { start: { lat: 28.6139, lon: 77.2090 }, end: { lat: 55.7558, lon: 37.6173 }, speed: 0.27, color: 0xdd66ff },
    { start: { lat: 19.0760, lon: 72.8777 }, end: { lat: 25.2048, lon: 55.2708 }, speed: 0.23, color: 0xff8866 },
    { start: { lat: 34.0522, lon: -118.2437 }, end: { lat: 41.8781, lon: -87.6298 }, speed: 0.25, color: 0x77ccff },
    { start: { lat: 52.5200, lon: 13.4050 }, end: { lat: 40.7128, lon: -74.0060 }, speed: 0.30, color: 0xff9966 },
    { start: { lat: 48.8566, lon: 2.3522 }, end: { lat: 55.7558, lon: 37.6173 }, speed: 0.27, color: 0x66ffaa }
];

class FlightInstance {
    constructor(route, model, startVec, endVec, speed) {
        this.route = route;
        this.model = model;
        this.startVec = startVec;
        this.endVec = endVec;
        this.t = Math.random() * 0.9;
        this.speed = speed;
        this.prevPos = startVec.clone();
    }
}

const aircrafts = [];
routes.forEach(route => {
    const startVec = latLonToVector(route.start.lat, route.start.lon, aircraftRadius);
    const endVec = latLonToVector(route.end.lat, route.end.lon, aircraftRadius);
    const model = createAircraftModel(route.color);
    model.castShadow = true;
    scene.add(model);
    model.position.copy(startVec);
    aircrafts.push(new FlightInstance(route, model, startVec, endVec, route.speed));
});

// --- Orientation Helper (banking effect) ---
function updateAircraftOrientation(model, currentPos, prevPos) {
    if (!prevPos) return;
    const direction = new THREE.Vector3().subVectors(currentPos, prevPos);
    if (direction.length() < 0.001) return;
    direction.normalize();
    const up = currentPos.clone().normalize();
    const right = new THREE.Vector3().crossVectors(up, direction).normalize();
    const newForward = new THREE.Vector3().crossVectors(right, up).normalize();
    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), newForward);
    model.quaternion.copy(quaternion);
    const lateralTilt = Math.sin(Date.now() * 0.008) * 0.1;
    const rollQuat = new THREE.Quaternion().setFromAxisAngle(newForward, lateralTilt);
    model.quaternion.premultiply(rollQuat);
}

// --- Animation Loop ---
let lastTimestamp = performance.now();
function animate() {
    const now = performance.now();
    let delta = Math.min(0.033, (now - lastTimestamp) / 1000);
    if (delta <= 0) delta = 0.016;
    lastTimestamp = now;
    
    aircrafts.forEach(aircraft => {
        let newT = aircraft.t + aircraft.speed * delta;
        if (newT >= 1.0) {
            newT = 2.0 - newT;
            const tempVec = aircraft.startVec.clone();
            aircraft.startVec = aircraft.endVec.clone();
            aircraft.endVec = tempVec;
        } else if (newT <= 0.0) {
            newT = -newT;
            const tempVec = aircraft.startVec.clone();
            aircraft.startVec = aircraft.endVec.clone();
            aircraft.endVec = tempVec;
        }
        aircraft.t = Math.max(0, Math.min(1, newT));
        const currentPos = new THREE.Vector3().lerpVectors(aircraft.startVec, aircraft.endVec, aircraft.t);
        aircraft.model.position.copy(currentPos);
        if (aircraft.prevPos) {
            updateAircraftOrientation(aircraft.model, currentPos, aircraft.prevPos);
        }
        aircraft.prevPos = currentPos.clone();
    });
    
    cloudMesh.rotation.y += 0.0007;
    const pulse = 0.45 + Math.sin(Date.now() * 0.0015) * 0.08;
    rimLight.intensity = pulse;
    warmFill.intensity = 0.35 + Math.sin(Date.now() * 0.0012) * 0.05;
    
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
}

animate();

// --- Handle Window Resize ---
window.addEventListener('resize', onWindowResize);
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

console.log('✅ Flight visualizer ready – ZOOM IN to see mountain terrain!');