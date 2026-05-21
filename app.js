// --- Three.js Setup for Mars 3D Scene ---

document.addEventListener("DOMContentLoaded", () => {
    initThreeJS();
    initScrollAnimations();
    initCursorGlow();
});

function initThreeJS() {
    // 1. Scene setup
    const scene = new THREE.Scene();

    // 2. Camera setup
    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    // Position camera to the left to balance planet on the right
    if (window.innerWidth > 768) {
        camera.position.set(-1.2, 0, 3.2);
    } else {
        // Center on mobile
        camera.position.set(0, 0, 4);
    }

    // 3. Renderer setup
    const canvas = document.querySelector('#mars-canvas');
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({ 
        canvas: canvas,
        antialias: true,
        alpha: true // Allow background to show through
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    // Optional: enable tone mapping for better colors
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;

    // 4. Create Mars Sphere
    // Using a high-segment geometry for a smooth sphere
    const geometry = new THREE.SphereGeometry(1, 64, 64);

    // Load Texture
    const textureLoader = new THREE.TextureLoader();
    
    // Using a reliable public URL for Mars texture
    const marsTextureUrl = 'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/mars_1k_color.jpg';
    const marsNormalMapUrl = 'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/mars_1k_normal.jpg';
    
    // Loading manager to handle when textures finish loading
    const manager = new THREE.LoadingManager();
    
    const texture = textureLoader.load(marsTextureUrl);
    const normalMap = textureLoader.load(marsNormalMapUrl); // Adding a normal map for realistic terrain bumps

    const material = new THREE.MeshStandardMaterial({
        map: texture,
        normalMap: normalMap,
        roughness: 0.8, // Mars is quite rough
        metalness: 0.1
    });

    const mars = new THREE.Mesh(geometry, material);
    // Initial tilt to look realistic
    mars.rotation.z = 25 * Math.PI / 180;
    scene.add(mars);

    // Add a very subtle atmosphere (glow)
    const atmosphereGeometry = new THREE.SphereGeometry(1.03, 64, 64);
    const atmosphereMaterial = new THREE.MeshBasicMaterial({
        color: 0xE2583E,
        transparent: true,
        opacity: 0.05,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending
    });
    const atmosphere = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial);
    scene.add(atmosphere);

    // --- Add Starry Background ---
    const starGeometry = new THREE.BufferGeometry();
    const starMaterial = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.015,
        transparent: true,
        opacity: 0.8,
    });
    
    const starVertices = [];
    for (let i = 0; i < 3000; i++) {
        const x = (Math.random() - 0.5) * 100;
        const y = (Math.random() - 0.5) * 100;
        const z = -Math.random() * 50 - 10; // Place mostly behind the planet
        starVertices.push(x, y, z);
    }
    
    starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starVertices, 3));
    const stars = new THREE.Points(starGeometry, starMaterial);
    scene.add(stars);

    // --- Add Orbital Rings ---
    const rings = new THREE.Group();
    
    const createRing = (radiusX, radiusY, rotationX, rotationY, rotationZ, color, satSpeed) => {
        const curve = new THREE.EllipseCurve(0, 0, radiusX, radiusY, 0, 2 * Math.PI, false, 0);
        const points = curve.getPoints(150);
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        
        // Use an AdditiveBlending line material for glowing effect
        const material = new THREE.LineBasicMaterial({ 
            color: color, 
            transparent: true, 
            opacity: 0.4,
            blending: THREE.AdditiveBlending 
        });
        
        const ring = new THREE.Line(geometry, material);
        ring.rotation.set(rotationX, rotationY, rotationZ);
        
        // Add a small satellite/node on the ring
        const satGeometry = new THREE.SphereGeometry(0.03, 16, 16);
        const satMaterial = new THREE.MeshBasicMaterial({ color: color });
        const satellite = new THREE.Mesh(satGeometry, satMaterial);
        
        // Store arbitrary phase/speed for animation
        satellite.userData = { angle: Math.random() * Math.PI * 2, speed: satSpeed, radiusX, radiusY };
        ring.add(satellite);
        
        return ring;
    };

    // Create 3 distinct rings like in the image
    const ring1 = createRing(1.6, 1.6, Math.PI / 1.8, Math.PI / 8, 0, 0x4CAF50, 0.005); // Inner green/blueish
    const ring2 = createRing(2.1, 2.1, Math.PI / 2.1, -Math.PI / 6, 0, 0x2196F3, 0.003); // Middle blue
    const ring3 = createRing(2.6, 2.6, Math.PI / 2.3, 0, Math.PI / 12, 0xFF9800, 0.002); // Outer orange

    rings.add(ring1, ring2, ring3);
    scene.add(rings);

    // 5. Lighting
    // Ambient light - low intensity
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.05);
    scene.add(ambientLight);

    // Directional light simulating the sun
    const sunLight = new THREE.DirectionalLight(0xffffff, 1.5);
    sunLight.position.set(5, 3, 5);
    scene.add(sunLight);
    
    // Add a secondary subtle light for the dark side
    const backLight = new THREE.DirectionalLight(0x334455, 0.2);
    backLight.position.set(-5, -3, -5);
    scene.add(backLight);

    // 6. Orbit Controls
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enablePan = false;
    controls.minDistance = 1.5;
    controls.maxDistance = 6;
    // Don't let user zoom in completely
    
    // Disable zoom on mobile to prevent scrolling issues, or handle gracefully
    // controls.enableZoom = window.innerWidth > 768;

    // 7. Animation Loop
    const clock = new THREE.Clock();

    function animate() {
        requestAnimationFrame(animate);

        const elapsedTime = clock.getElapsedTime();

        // Slowly rotate Mars on its axis
        mars.rotation.y += 0.0005;

        // Animate stars slowly
        stars.rotation.y += 0.0001;

        // Animate rings
        rings.rotation.y += 0.0002;
        rings.rotation.z += 0.0001;

        // Animate satellites along the rings
        rings.children.forEach((ring) => {
            const sat = ring.children[0];
            if (sat && sat.userData) {
                sat.userData.angle += sat.userData.speed;
                sat.position.x = Math.cos(sat.userData.angle) * sat.userData.radiusX;
                sat.position.y = Math.sin(sat.userData.angle) * sat.userData.radiusY;
            }
        });

        // Update controls (required for damping)
        controls.update();

        // Render
        renderer.render(scene, camera);
    }

    animate();

    // 8. Responsive Design: Handle Window Resize
    window.addEventListener('resize', () => {
        // Update camera position based on screen size
        if (window.innerWidth > 768) {
            camera.position.x = -1.2;
        } else {
            camera.position.x = 0;
        }
        
        // Update camera aspect ratio
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();

        // Update renderer size
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    });
}

// --- UI Interactivity & Scroll Animations ---
function initScrollAnimations() {
    const statCards = document.querySelectorAll('.stat-card');

    const observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 0.15 // Trigger when 15% of the element is visible
    };

    const observer = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                // Add the 'visible' class which triggers the CSS transition
                entry.target.classList.add('visible');
                // Stop observing once animated in
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    statCards.forEach(card => {
        observer.observe(card);
    });
}

// --- Cursor Glow Effect ---
function initCursorGlow() {
    const cursorGlow = document.getElementById('cursor-glow');
    if (!cursorGlow) return;

    window.addEventListener('mousemove', (e) => {
        // Direct style update with CSS transition works nicely for trailing effect
        cursorGlow.style.left = `${e.clientX}px`;
        cursorGlow.style.top = `${e.clientY}px`;
    });
}
