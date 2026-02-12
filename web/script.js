import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// DOM Elements
const loaderEl = document.getElementById("loader");
const select = document.getElementById("dataset");
const errorEl = document.getElementById("error-log");
const metaVerts = document.getElementById("meta-verts");
const metaTris = document.getElementById("meta-tris");
const btnWireframe = document.getElementById("btn-wireframe");
const btnAutoRotate = document.getElementById("btn-autorotate");

// State
let isWireframe = false;
let isAutoRotating = true;

function log(msg) {
    console.log(msg);
}

function error(msg) {
    console.error(msg);
    if (errorEl) {
        errorEl.style.display = "block";
        errorEl.innerText += `[App Error]: ${msg}\n`;
    }
}

function updateMetadata(mesh) {
    if (!mesh || !mesh.geometry) return;
    const verts = mesh.geometry.attributes.position.count;
    const tris = mesh.index ? mesh.index.count / 3 : verts / 3;

    metaVerts.innerText = verts.toLocaleString();
    metaTris.innerText = Math.floor(tris).toLocaleString();
}

function setLoader(visible) {
    loaderEl.style.display = visible ? "flex" : "none";
}

try {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x121212); // Matches CSS

    const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 1000);
    camera.position.set(0, 0, 2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    document.getElementById("viewer-container").appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = isAutoRotating;
    controls.autoRotateSpeed = 2.0;

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(5, 10, 7);
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x4CAF50, 0.8); // Greenish rim light to match accent
    rimLight.position.set(-5, 5, -5);
    scene.add(rimLight);

    // Loader
    const loader = new GLTFLoader();
    let currentModel = null;

    function loadModel(filename) {
        if (!filename) return;

        setLoader(true);

        if (currentModel) {
            scene.remove(currentModel);
            currentModel = null;
        }

        const path = `models/${filename}`;

        loader.load(path, (gltf) => {
            currentModel = gltf.scene;

            // Apply Material & Settings
            const clayMaterial = new THREE.MeshStandardMaterial({
                color: 0xffffff, // White base to let vertex colors show
                vertexColors: true,
                roughness: 0.6,
                metalness: 0.2,
                side: THREE.DoubleSide,
                wireframe: isWireframe
            });

            let mainMesh = null;

            currentModel.traverse((child) => {
                if (child.isMesh) {
                    child.material = clayMaterial;
                    child.castShadow = true;
                    child.receiveShadow = true;
                    if (!mainMesh) mainMesh = child; // Grab first mesh for metadata
                }
            });

            scene.add(currentModel);

            // Auto-center
            const box = new THREE.Box3().setFromObject(currentModel);
            const size = box.getSize(new THREE.Vector3()).length();
            const center = box.getCenter(new THREE.Vector3());

            controls.reset();
            currentModel.position.x += (currentModel.position.x - center.x);
            currentModel.position.y += (currentModel.position.y - center.y);
            currentModel.position.z += (currentModel.position.z - center.z);

            controls.maxDistance = size * 10;
            camera.near = size / 100;
            camera.far = size * 100;
            camera.updateProjectionMatrix();

            camera.position.copy(center);
            camera.position.x += size / 2.0;
            camera.position.y += size / 5.0;
            camera.position.z += size / 2.0;
            camera.lookAt(center);

            if (mainMesh) updateMetadata(mainMesh);
            setLoader(false);

        }, undefined, (err) => {
            setLoader(false);
            error(`Failed to load ${filename}: ${err.message}`);
        });
    }

    // UI Event Listeners
    btnWireframe.addEventListener("click", () => {
        isWireframe = !isWireframe;
        btnWireframe.classList.toggle("active", isWireframe);

        if (currentModel) {
            currentModel.traverse((child) => {
                if (child.isMesh) {
                    child.material.wireframe = isWireframe;
                }
            });
        }
    });

    btnAutoRotate.addEventListener("click", () => {
        isAutoRotating = !isAutoRotating;
        controls.autoRotate = isAutoRotating;
        btnAutoRotate.classList.toggle("active", isAutoRotating);
    });

    select.addEventListener("change", () => loadModel(select.value));

    // Dynamic Loading
    async function init() {
        try {
            const response = await fetch('/api/datasets');
            if (!response.ok) throw new Error('Failed to fetch datasets');

            const datasets = await response.json();

            select.innerHTML = '';

            if (datasets.length === 0) {
                const opt = document.createElement('option');
                opt.text = "No models found";
                select.add(opt);
                return;
            }

            datasets.forEach(name => {
                const opt = document.createElement('option');
                opt.value = name;
                opt.text = name.replace('.glb', '');
                select.add(opt);
            });

            loadModel(datasets[0]);

        } catch (err) {
            setLoader(false);
            error(`API Error: ${err.message}`);
        }
    }

    init();

    window.addEventListener("resize", () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    function animate() {
        requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
    }
    animate();

} catch (e) {
    setLoader(false);
    error(`Initialization crashed: ${e.message}`);
}
