const _tempQ1 = new THREE.Quaternion();
const _tempQ2 = new THREE.Quaternion();
const _tempEuler = new THREE.Euler();

let _defaultFont = null;
if (window.THREE && THREE.FontLoader) {
    new THREE.FontLoader().load('https://unpkg.com/three@0.128.0/examples/fonts/helvetiker_regular.typeface.json', (font) => {
        _defaultFont = font;
    });
}

function Viewport() {
    const containerRef = React.useRef(null);
    const { objects, selectedId, setSelectedId, updateObject, saveHistory, transformMode, setTransformMode, frame, activeCameraId, isPlaying, fps, addObject } = React.useContext(SceneContext);
    const [space, setSpace] = React.useState('local'); // Default to local space

    const handleVideoUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        addObject('Video', { videoUrl: url, name: file.name, transparent: true });
        e.target.value = null; // reset
    };
    
    const sceneRef = React.useRef(null);
    const cameraRef = React.useRef(null);
    const sceneCamerasRef = React.useRef({}); // Store actual THREE.Cameras for scene camera objects
    const cameraHelpersRef = React.useRef({}); // Store THREE.CameraHelper objects
    const lightHelpersRef = React.useRef({}); // Store THREE.DirectionalLightHelper objects
    const sceneLightsRef = React.useRef({});
    const texturesRef = React.useRef({});
    const videosRef = React.useRef({});
    const audiosRef = React.useRef({});
    const rendererRef = React.useRef(null);
    const meshesRef = React.useRef({});
    const controlsRef = React.useRef(null);
    const transformControlRef = React.useRef(null);
    const targetFocusRef = React.useRef(null);

    React.useEffect(() => {
        if (!containerRef.current || !window.THREE) return;

        // Init Scene
        const scene = new THREE.Scene();
        scene.background = new THREE.Color('#1a1a1a');
        sceneRef.current = scene;

        // Grid & Axes
        const grid = new THREE.GridHelper(20, 20, '#444444', '#2a2a2a');
        scene.add(grid);
        const axesHelper = new THREE.AxesHelper(2);
        scene.add(axesHelper);

        // Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        scene.add(ambientLight);
        const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
        dirLight.position.set(5, 10, 5);
        scene.add(dirLight);

        sceneLightsRef.current = { ambient: ambientLight, directional: dirLight };

        // Camera
        const camera = new THREE.PerspectiveCamera(45, containerRef.current.clientWidth / containerRef.current.clientHeight, 0.1, 1000);
        camera.position.set(5, 5, 8);
        camera.lookAt(0, 0, 0);
        cameraRef.current = camera;

        // Renderer
        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
        renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
        containerRef.current.innerHTML = '';
        containerRef.current.appendChild(renderer.domElement);
        rendererRef.current = renderer;

        // OrbitControls
        const orbitControls = new THREE.OrbitControls(camera, renderer.domElement);
        orbitControls.enableDamping = true;
        orbitControls.dampingFactor = 0.05;
        controlsRef.current = orbitControls;

        // TransformControls
        const transformControl = new THREE.TransformControls(camera, renderer.domElement);
        transformControl.addEventListener('dragging-changed', function (event) {
            orbitControls.enabled = !event.value;
            // Save history when dragging stops
            if (!event.value && latestObjectsRef.current) {
                // We use window dispatch or handle it via effect, but since we are in setup we can't directly call contextual saveHistory reliably without refs.
                // We'll handle drag-end in the other effect
            }
        });
        scene.add(transformControl);
        transformControlRef.current = transformControl;

        // Raycaster for selection
        const raycaster = new THREE.Raycaster();
        const mouse = new THREE.Vector2();
        
        let pointerDownPos = { x: 0, y: 0 };
        
        const onPointerDown = (event) => {
            pointerDownPos = { x: event.clientX, y: event.clientY };
        };

        const onPointerUp = (event) => {
            if (transformControl.dragging) return;
            
            // Check distance to ensure it's a click, not a drag (OrbitControls drag)
            const dist = Math.hypot(event.clientX - pointerDownPos.x, event.clientY - pointerDownPos.y);
            if (dist > 5) return;
            
            const rect = renderer.domElement.getBoundingClientRect();
            mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

            raycaster.setFromCamera(mouse, camera);
            
            // Only intersect with object meshes
            const interactables = Object.values(meshesRef.current);
            const intersects = raycaster.intersectObjects(interactables);

            if (intersects.length > 0) {
                const objectId = Object.keys(meshesRef.current).find(key => meshesRef.current[key] === intersects[0].object);
                if (objectId) {
                    setSelectedId(objectId);
                }
            } else {
                setSelectedId(null);
            }
        };
        renderer.domElement.addEventListener('pointerdown', onPointerDown);
        renderer.domElement.addEventListener('pointerup', onPointerUp);

        // Keyboard shortcuts
        const onKeyDown = (event) => {
            switch (event.key.toLowerCase()) {
                case 'w': setTransformMode('translate'); break;
                case 'e': setTransformMode('rotate'); break;
                case 'r': setTransformMode('scale'); break;
            }
        };
        window.addEventListener('keydown', onKeyDown);

        // Helper to evaluate and apply frame state synchronously
        const applyFrameState = (frameNum) => {
            objects.forEach(obj => {
                let mesh = meshesRef.current[obj.id];
                if (!mesh) return;

                let currPos = obj.position;
                let currRot = obj.rotation;
                let currScale = obj.scale;

                if (obj.keyframes && Object.keys(obj.keyframes).length > 0) {
                    const kfKeys = Object.keys(obj.keyframes).map(Number).sort((a,b)=>a-b);
                    let prevKf = kfKeys[0];
                    let nextKf = kfKeys[kfKeys.length - 1];

                    for(let i=0; i<kfKeys.length; i++) {
                        if (frameNum >= kfKeys[i]) prevKf = kfKeys[i];
                        if (frameNum <= kfKeys[i]) {
                            nextKf = kfKeys[i];
                            break;
                        }
                    }

                    if (prevKf === nextKf) {
                        currPos = obj.keyframes[prevKf].position;
                        currRot = obj.keyframes[prevKf].rotation;
                        currScale = obj.keyframes[prevKf].scale;
                    } else {
                        let ratio = (frameNum - prevKf) / (nextKf - prevKf);
                        // Smoothstep easing for buttery smooth animations (ease-in-out)
                        ratio = ratio * ratio * (3 - 2 * ratio);

                        const pK = obj.keyframes[prevKf];
                        const nK = obj.keyframes[nextKf];
                        
                        currPos = pK.position.map((v, i) => v + (nK.position[i] - v) * ratio);
                        currScale = pK.scale.map((v, i) => v + (nK.scale[i] - v) * ratio);
                        
                        _tempEuler.set(pK.rotation[0]*Math.PI/180, pK.rotation[1]*Math.PI/180, pK.rotation[2]*Math.PI/180, 'XYZ');
                        _tempQ1.setFromEuler(_tempEuler);
                        _tempEuler.set(nK.rotation[0]*Math.PI/180, nK.rotation[1]*Math.PI/180, nK.rotation[2]*Math.PI/180, 'XYZ');
                        _tempQ2.setFromEuler(_tempEuler);
                        _tempQ1.slerp(_tempQ2, ratio);
                        _tempEuler.setFromQuaternion(_tempQ1);
                        currRot = [_tempEuler.x*180/Math.PI, _tempEuler.y*180/Math.PI, _tempEuler.z*180/Math.PI];
                    }
                }

                if (!transformControlRef.current?.dragging || selectedId !== obj.id) {
                    mesh.position.set(...currPos);
                    mesh.rotation.set(
                        currRot[0] * (Math.PI / 180), 
                        currRot[1] * (Math.PI / 180), 
                        currRot[2] * (Math.PI / 180)
                    );
                    mesh.scale.set(...currScale);
                }

                if (obj.type === 'Camera' && sceneCamerasRef.current[obj.id]) {
                    const cam = sceneCamerasRef.current[obj.id];
                    cam.position.copy(mesh.position);
                    cam.rotation.copy(mesh.rotation);
                    cam.updateMatrixWorld();
                    
                    if (cameraHelpersRef.current[obj.id]) {
                        cameraHelpersRef.current[obj.id].update();
                    }
                }
            });
        };

        // Expose a function for the render modal to force a synchronous frame draw
        window.__MUZAM_RENDER_FRAME__ = (frameNum, quality) => {
            // Apply quality settings
            if (quality === 'Low') {
                renderer.setPixelRatio(1);
            } else if (quality === 'Medium') {
                renderer.setPixelRatio(window.devicePixelRatio || 1);
            } else if (quality === 'High') {
                renderer.setPixelRatio((window.devicePixelRatio || 1) * 1.5);
            }

            applyFrameState(frameNum);
            
            const activeCamId = window.__ACTIVE_CAMERA_ID__;
            const renderCamera = (activeCamId && sceneCamerasRef.current[activeCamId]) ? sceneCamerasRef.current[activeCamId] : camera;
            
            // Hide helpers during render
            Object.values(cameraHelpersRef.current).forEach(h => h.visible = false);
            const grid = scene.children.find(c => c instanceof THREE.GridHelper);
            const axes = scene.children.find(c => c instanceof THREE.AxesHelper);
            if (grid) grid.visible = false;
            if (axes) axes.visible = false;
            if (transformControlRef.current) transformControlRef.current.visible = false;

            renderer.render(scene, renderCamera);

            // Restore helpers
            if (grid) grid.visible = true;
            if (axes) axes.visible = true;
            if (transformControlRef.current) transformControlRef.current.visible = true;
            Object.keys(cameraHelpersRef.current).forEach(id => {
                const obj = objects.find(o => o.id === id);
                if (obj && obj.visible && activeCamId !== id && selectedId === id) {
                    cameraHelpersRef.current[id].visible = true;
                }
            });
            
            return renderer.domElement;
        };

        // Animation Loop
        let animationFrameId;
        const animate = () => {
            animationFrameId = requestAnimationFrame(animate);
            
            // Only update orbit controls if we are not looking through a scene camera
            if (!window.__ACTIVE_CAMERA_ID__) {
                orbitControls.update();
            }
            
            const activeCamId = window.__ACTIVE_CAMERA_ID__;
            const renderCamera = (activeCamId && sceneCamerasRef.current[activeCamId]) ? sceneCamerasRef.current[activeCamId] : camera;
            
            renderer.render(scene, renderCamera);
        };
        animate();

        // Handle Resize
        const handleResize = () => {
            if (!containerRef.current) return;
            camera.aspect = containerRef.current.clientWidth / containerRef.current.clientHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
        };
        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('keydown', onKeyDown);
            renderer.domElement.removeEventListener('pointerdown', onPointerDown);
            renderer.domElement.removeEventListener('pointerup', onPointerUp);
            cancelAnimationFrame(animationFrameId);
            renderer.dispose();
            transformControl.dispose();
        };
    }, []);

    const frameRef = React.useRef(frame);
    const latestObjectsRef = React.useRef(objects);
    React.useEffect(() => {
        frameRef.current = frame;
        latestObjectsRef.current = objects;
    }, [frame, objects]);

    const prevSelectedIdRef = React.useRef(selectedId);
    React.useEffect(() => {
        if (selectedId !== prevSelectedIdRef.current) {
            prevSelectedIdRef.current = selectedId;
            
            if (selectedId && controlsRef.current && !activeCameraId) {
                const obj = objects.find(o => o.id === selectedId);
                if (obj && obj.position) {
                    controlsRef.current.target.set(obj.position[0], obj.position[1], obj.position[2]);
                    controlsRef.current.update();
                }
            }
        }
    }, [selectedId, activeCameraId, objects]);

    React.useEffect(() => {
        window.__ACTIVE_CAMERA_ID__ = activeCameraId;
        if (controlsRef.current) {
            controlsRef.current.enabled = !activeCameraId; // Disable orbit when jumped in
        }
    }, [activeCameraId]);

    // Handle TransformControl Change
    React.useEffect(() => {
        if (!transformControlRef.current || !selectedId) return;
        
        const handleChange = () => {
            const mesh = meshesRef.current[selectedId];
            if (!mesh) return;
            
            const obj = objects.find(o => o.id === selectedId);
            if (!obj) return;
            
            const newPos = [mesh.position.x, mesh.position.y, mesh.position.z];
            const newRot = [
                mesh.rotation.x * (180 / Math.PI), 
                mesh.rotation.y * (180 / Math.PI), 
                mesh.rotation.z * (180 / Math.PI)
            ];
            const newScale = [mesh.scale.x, mesh.scale.y, mesh.scale.z];

            const updates = {
                position: newPos,
                rotation: newRot,
                scale: newScale
            };

            // Auto Keyframe system: triggers if object already has at least one keyframe
            if (obj.keyframes && Object.keys(obj.keyframes).length > 0) {
                updates.keyframes = {
                    ...obj.keyframes,
                    [frameRef.current]: {
                        position: newPos,
                        rotation: newRot,
                        scale: newScale
                    }
                };
            }

            updateObject(selectedId, updates, true); // update continuously but skip history
        };

        const handleDragEnd = (event) => {
            if (!event.value) { // dragging stopped
                updateObject(selectedId, {}); // trigger history save
            }
        };

        const transformControl = transformControlRef.current;
        transformControl.addEventListener('change', handleChange);
        transformControl.addEventListener('dragging-changed', handleDragEnd);
        return () => {
            transformControl.removeEventListener('change', handleChange);
            transformControl.removeEventListener('dragging-changed', handleDragEnd);
        }
    }, [selectedId, objects, updateObject]);

    // Sync objects with Scene
    React.useEffect(() => {
        if (!sceneRef.current) return;
        const scene = sceneRef.current;
        const currentIds = new Set(objects.map(o => o.id));

        // Remove deleted
        Object.keys(meshesRef.current).forEach(id => {
            if (!currentIds.has(id)) {
                if (videosRef.current[id]) {
                    videosRef.current[id].pause();
                    videosRef.current[id].removeAttribute('src');
                    videosRef.current[id].load();
                    delete videosRef.current[id];
                }
                if (audiosRef.current[id]) {
                    audiosRef.current[id].pause();
                    audiosRef.current[id].removeAttribute('src');
                    audiosRef.current[id].load();
                    delete audiosRef.current[id];
                }
                if (transformControlRef.current?.object === meshesRef.current[id]) {
                    transformControlRef.current.detach();
                }
                scene.remove(meshesRef.current[id]);
                delete meshesRef.current[id];
                
                if (cameraHelpersRef.current[id]) {
                    scene.remove(cameraHelpersRef.current[id]);
                    cameraHelpersRef.current[id].dispose();
                    delete cameraHelpersRef.current[id];
                }
                if (lightHelpersRef.current[id]) {
                    scene.remove(lightHelpersRef.current[id]);
                    lightHelpersRef.current[id].dispose();
                    delete lightHelpersRef.current[id];
                }
                if (sceneCamerasRef.current[id]) {
                    delete sceneCamerasRef.current[id];
                }
            }
        });

        // Add / Update
        objects.forEach(obj => {
            let mesh = meshesRef.current[obj.id];
            
            if (!mesh) {
                // Create new geometry
                let geometry;
                if (obj.type === 'Model' && obj.modelUrl) {
                    mesh = new THREE.Group(); // Placeholder until loaded
                    scene.add(mesh);
                    meshesRef.current[obj.id] = mesh;
                    
                    const loader = new THREE.GLTFLoader();
                    loader.load(obj.modelUrl, (gltf) => {
                        mesh.add(gltf.scene);
                    });
                } else if (obj.type === 'Light') {
                    mesh = new THREE.Group();
                    const helperGeo = new THREE.OctahedronGeometry(0.2);
                    const helperMat = new THREE.MeshBasicMaterial({ color: obj.color, wireframe: true });
                    const helper = new THREE.Mesh(helperGeo, helperMat);
                    mesh.add(helper);
                    
                    let realLight;
                    if (obj.lightType === 'directional') {
                        realLight = new THREE.DirectionalLight(obj.color, obj.intensity || 1);
                        realLight.target.position.set(0, 0, -1);
                        mesh.add(realLight.target);
                    } else if (obj.lightType === 'ambient') {
                        realLight = new THREE.AmbientLight(obj.color, obj.intensity || 1);
                    } else {
                        realLight = new THREE.PointLight(obj.color, obj.intensity || 1, obj.distance || 100);
                    }
                    
                    mesh.userData.realLight = realLight;
                    mesh.userData.lightType = obj.lightType;
                    mesh.add(realLight);

                    scene.add(mesh);
                    meshesRef.current[obj.id] = mesh;
                } else if (obj.type === 'Video' && obj.videoUrl) {
                    mesh = new THREE.Group();
                    scene.add(mesh);
                    meshesRef.current[obj.id] = mesh;

                    const video = document.createElement('video');
                    video.src = obj.videoUrl;
                    video.loop = true;
                    video.muted = true;
                    video.crossOrigin = "anonymous";
                    video.currentTime = frameRef.current / fps;
                    videosRef.current[obj.id] = video;

                    const texture = new THREE.VideoTexture(video);
                    texture.minFilter = THREE.LinearFilter;
                    texture.magFilter = THREE.LinearFilter;
                    
                    const material = new THREE.MeshStandardMaterial({ 
                        map: texture, 
                        transparent: obj.transparent !== false, 
                        side: THREE.DoubleSide,
                        opacity: obj.opacity !== undefined ? obj.opacity : 1
                    });
                    
                    video.onloadedmetadata = () => {
                        const aspect = video.videoWidth / video.videoHeight;
                        const geometry = new THREE.PlaneGeometry(2 * aspect, 2);
                        const plane = new THREE.Mesh(geometry, material);
                        mesh.add(plane);
                    };
                } else if (obj.type === 'Audio' && obj.audioUrl) {
                    mesh = new THREE.Group(); // invisible helper container
                    scene.add(mesh);
                    meshesRef.current[obj.id] = mesh;

                    const audio = new Audio(obj.audioUrl);
                    audio.loop = true;
                    audio.volume = obj.volume !== undefined ? obj.volume : 1;
                    audio.currentTime = frameRef.current / fps;
                    audiosRef.current[obj.id] = audio;
                } else {
                    if (obj.type === 'Cube') {
                        geometry = new THREE.BoxGeometry();
                    } else if (obj.type === 'Sphere') {
                        geometry = new THREE.SphereGeometry(0.5, 32, 16);
                    } else if (obj.type === 'Plane') {
                        geometry = new THREE.PlaneGeometry(2, 2);
                        geometry.rotateX(-Math.PI / 2);
                    } else if (obj.type === 'Cylinder') {
                        geometry = new THREE.CylinderGeometry(0.5, 0.5, 1, 32);
                    } else if (obj.type === 'Text') {
                        let currentFont = _defaultFont;
                        if (obj.fontData && window.THREE.Font) {
                            currentFont = new window.THREE.Font(obj.fontData);
                        }
                        
                        if (currentFont && THREE.TextGeometry) {
                            geometry = new THREE.TextGeometry(obj.text || 'Muzam 3D', {
                                font: currentFont,
                                size: obj.fontSize || 1,
                                height: obj.depth || 0.2,
                                curveSegments: 12,
                                bevelEnabled: obj.bevel || false,
                                bevelThickness: 0.03,
                                bevelSize: 0.02,
                                bevelOffset: 0,
                                bevelSegments: 5
                            });
                            geometry.center();
                        } else {
                            geometry = new THREE.BoxGeometry(2, 0.5, 0.2); // Fallback if font not loaded
                        }
                    } else if (obj.type === 'Camera') {
                        // Create a visual representation of the camera
                        geometry = new THREE.BoxGeometry(0.6, 0.4, 0.8);
                        
                        // Also create the actual perspective camera for viewing
                        const cam = new THREE.PerspectiveCamera(45, containerRef.current.clientWidth / containerRef.current.clientHeight, 0.1, 1000);
                        sceneCamerasRef.current[obj.id] = cam;
                    }

                    const material = new THREE.MeshStandardMaterial({ 
                        color: obj.color,
                        roughness: obj.roughness !== undefined ? obj.roughness : 0.5,
                        metalness: obj.metalness !== undefined ? obj.metalness : 0.1,
                        transparent: obj.transparent || false,
                        opacity: obj.opacity !== undefined ? obj.opacity : 1
                    });

                    mesh = new THREE.Mesh(geometry, material);
                    
                    if (obj.type === 'Camera') {
                        // Add lens representation
                        const lensGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.3);
                        lensGeo.rotateX(Math.PI / 2);
                        const lensMat = new THREE.MeshStandardMaterial({ color: '#222' });
                        const lens = new THREE.Mesh(lensGeo, lensMat);
                        lens.position.z = -0.5;
                        mesh.add(lens);
                    }
                    
                    if (obj.type === 'Text') {
                        mesh.userData.text = obj.text;
                        mesh.userData.fontSize = obj.fontSize;
                        mesh.userData.depth = obj.depth;
                        mesh.userData.bevel = obj.bevel;
                    }

                    scene.add(mesh);
                    meshesRef.current[obj.id] = mesh;
                }
            }

            // Re-generate text geometry if properties changed
            if (obj.type === 'Text' && mesh && THREE.TextGeometry) {
                let currentFont = _defaultFont;
                if (obj.fontData && window.THREE.Font) {
                    currentFont = new window.THREE.Font(obj.fontData);
                }

                if (currentFont && (mesh.userData.text !== obj.text || mesh.userData.fontSize !== obj.fontSize || 
                    mesh.userData.depth !== obj.depth || mesh.userData.bevel !== obj.bevel || mesh.userData.fontData !== obj.fontData || mesh.geometry.type === 'BoxGeometry')) {
                    
                    if (mesh.geometry) mesh.geometry.dispose();
                    mesh.geometry = new THREE.TextGeometry(obj.text || 'Muzam 3D', {
                        font: currentFont,
                        size: obj.fontSize || 1,
                        height: obj.depth || 0.2,
                        curveSegments: 12,
                        bevelEnabled: obj.bevel || false,
                        bevelThickness: 0.03,
                        bevelSize: 0.02,
                        bevelOffset: 0,
                        bevelSegments: 5
                    });
                    mesh.geometry.center();
                    
                    mesh.userData.text = obj.text;
                    mesh.userData.fontSize = obj.fontSize;
                    mesh.userData.depth = obj.depth;
                    mesh.userData.bevel = obj.bevel;
                    mesh.userData.fontData = obj.fontData;
                }
            }

            // Simple Keyframe Interpolation logic (if playing or scrubbed)
            let currPos = obj.position;
            let currRot = obj.rotation;
            let currScale = obj.scale;

            if (obj.keyframes && Object.keys(obj.keyframes).length > 0) {
                const kfKeys = Object.keys(obj.keyframes).map(Number).sort((a,b)=>a-b);
                let prevKf = kfKeys[0];
                let nextKf = kfKeys[kfKeys.length - 1];

                for(let i=0; i<kfKeys.length; i++) {
                    if (frame >= kfKeys[i]) prevKf = kfKeys[i];
                    if (frame <= kfKeys[i]) {
                        nextKf = kfKeys[i];
                        break;
                    }
                }

                if (prevKf === nextKf) {
                    currPos = obj.keyframes[prevKf].position;
                    currRot = obj.keyframes[prevKf].rotation;
                    currScale = obj.keyframes[prevKf].scale;
                } else {
                    let ratio = (frame - prevKf) / (nextKf - prevKf);
                    // Smoothstep easing for buttery smooth animations (ease-in-out)
                    ratio = ratio * ratio * (3 - 2 * ratio);

                    const pK = obj.keyframes[prevKf];
                    const nK = obj.keyframes[nextKf];
                    
                    currPos = pK.position.map((v, i) => v + (nK.position[i] - v) * ratio);
                    currScale = pK.scale.map((v, i) => v + (nK.scale[i] - v) * ratio);
                    
                    // Quaternion slerp for rotation to avoid gimbal lock/axis bleed without excessive garbage collection
                    _tempEuler.set(pK.rotation[0]*Math.PI/180, pK.rotation[1]*Math.PI/180, pK.rotation[2]*Math.PI/180, 'XYZ');
                    _tempQ1.setFromEuler(_tempEuler);
                    _tempEuler.set(nK.rotation[0]*Math.PI/180, nK.rotation[1]*Math.PI/180, nK.rotation[2]*Math.PI/180, 'XYZ');
                    _tempQ2.setFromEuler(_tempEuler);
                    _tempQ1.slerp(_tempQ2, ratio);
                    _tempEuler.setFromQuaternion(_tempQ1);
                    currRot = [_tempEuler.x*180/Math.PI, _tempEuler.y*180/Math.PI, _tempEuler.z*180/Math.PI];
                }
            }

            // Update Global Scene Lighting based on the first Camera found
            if (obj.type === 'Camera' && sceneLightsRef.current) {
                sceneLightsRef.current.ambient.color.set(obj.ambientColor || '#ffffff');
                sceneLightsRef.current.ambient.intensity = obj.ambientIntensity !== undefined ? obj.ambientIntensity : 0.6;
                
                sceneLightsRef.current.directional.color.set(obj.dirColor || '#ffffff');
                sceneLightsRef.current.directional.intensity = obj.dirIntensity !== undefined ? obj.dirIntensity : 0.8;
            }

            // Apply Transforms (avoid applying if we are currently dragging to prevent stutter)
            if (!transformControlRef.current?.dragging || selectedId !== obj.id) {
                mesh.position.set(...currPos);
                mesh.rotation.set(
                    currRot[0] * (Math.PI / 180), 
                    currRot[1] * (Math.PI / 180), 
                    currRot[2] * (Math.PI / 180)
                );
                mesh.scale.set(...currScale);
            }
            
            if (obj.type === 'Camera' && sceneCamerasRef.current[obj.id]) {
                const cam = sceneCamerasRef.current[obj.id];
                cam.position.copy(mesh.position);
                cam.rotation.copy(mesh.rotation);
                cam.updateMatrixWorld();
                
                if (!cameraHelpersRef.current[obj.id]) {
                    const helper = new THREE.CameraHelper(cam);
                    scene.add(helper);
                    cameraHelpersRef.current[obj.id] = helper;
                }
                
                const helper = cameraHelpersRef.current[obj.id];
                helper.update();
                
                // Hide the camera mesh and helper if we are looking through it!
                const isVisible = activeCameraId !== obj.id && obj.visible;
                mesh.visible = isVisible;
                helper.visible = isVisible && selectedId === obj.id;
            } else if (obj.type === 'Light') {
                mesh.visible = obj.visible;
                if (mesh.children && mesh.children[0] && mesh.children[0].material) {
                    mesh.children[0].material.color.set(obj.color);
                }
                
                // Recreate light if type changed
                if (mesh.userData.lightType !== obj.lightType) {
                    if (mesh.userData.realLight) {
                        if (mesh.userData.lightType === 'directional') {
                            mesh.remove(mesh.userData.realLight.target);
                        }
                        mesh.remove(mesh.userData.realLight);
                    }
                    
                    let realLight;
                    if (obj.lightType === 'directional') {
                        realLight = new THREE.DirectionalLight(obj.color, obj.intensity || 1);
                        realLight.target.position.set(0, 0, -1);
                        mesh.add(realLight.target);
                    } else if (obj.lightType === 'ambient') {
                        realLight = new THREE.AmbientLight(obj.color, obj.intensity || 1);
                    } else {
                        realLight = new THREE.PointLight(obj.color, obj.intensity || 1, obj.distance || 100);
                    }
                    
                    mesh.userData.realLight = realLight;
                    mesh.userData.lightType = obj.lightType;
                    mesh.add(realLight);
                }
                
                // Update real light properties
                if (mesh.userData.realLight) {
                    mesh.userData.realLight.color.set(obj.color);
                    mesh.userData.realLight.intensity = obj.intensity !== undefined ? obj.intensity : 1;
                    if (obj.lightType === 'point' && mesh.userData.realLight.distance !== undefined) {
                        mesh.userData.realLight.distance = obj.distance !== undefined ? obj.distance : 10;
                    }
                }

                // Helper for directional light
                if (obj.lightType === 'directional') {
                    if (!lightHelpersRef.current[obj.id]) {
                        const helper = new THREE.DirectionalLightHelper(mesh.userData.realLight, 1);
                        scene.add(helper);
                        lightHelpersRef.current[obj.id] = helper;
                    }
                    const helper = lightHelpersRef.current[obj.id];
                    helper.update();
                    helper.visible = selectedId === obj.id && obj.visible;
                } else {
                    if (lightHelpersRef.current[obj.id]) {
                        scene.remove(lightHelpersRef.current[obj.id]);
                        lightHelpersRef.current[obj.id].dispose();
                        delete lightHelpersRef.current[obj.id];
                    }
                }
            } else if (obj.type === 'Video') {
                mesh.visible = obj.visible;
                if (mesh.children && mesh.children[0] && mesh.children[0].material) {
                    const mat = mesh.children[0].material;
                    mat.transparent = obj.transparent !== false;
                    mat.opacity = obj.opacity !== undefined ? obj.opacity : 1;
                    mat.needsUpdate = true;
                }
            } else {
                mesh.visible = obj.visible;
                if (mesh.material) {
                    mesh.material.color.set(obj.color);
                    mesh.material.roughness = obj.roughness !== undefined ? obj.roughness : 0.5;
                    mesh.material.metalness = obj.metalness !== undefined ? obj.metalness : 0.1;
                    mesh.material.transparent = obj.transparent || false;
                    mesh.material.opacity = obj.opacity !== undefined ? obj.opacity : 1;
                    
                    if (obj.textureUrl) {
                        if (!texturesRef.current[obj.textureUrl]) {
                            const loader = new THREE.TextureLoader();
                            texturesRef.current[obj.textureUrl] = loader.load(obj.textureUrl, () => {
                                mesh.material.needsUpdate = true;
                            });
                            mesh.material.map = texturesRef.current[obj.textureUrl];
                        } else {
                            if (mesh.material.map !== texturesRef.current[obj.textureUrl]) {
                                mesh.material.map = texturesRef.current[obj.textureUrl];
                            }
                        }
                    } else {
                        if (mesh.material.map) {
                            mesh.material.map = null;
                        }
                    }
                    mesh.material.needsUpdate = true;
                }
            }
        });

        // Update TransformControl Attach/Detach and Space
        if (transformControlRef.current) {
            transformControlRef.current.setMode(transformMode);
            transformControlRef.current.setSpace(space);
            
            const selectedObj = objects.find(o => o.id === selectedId);
            if (selectedId && meshesRef.current[selectedId] && selectedObj?.visible && selectedObj?.type !== 'Audio') {
                if (transformControlRef.current.object !== meshesRef.current[selectedId]) {
                    transformControlRef.current.attach(meshesRef.current[selectedId]);
                }
            } else {
                transformControlRef.current.detach();
            }
        }

    }, [objects, selectedId, transformMode, space, frame]);

    // Sync videos & audios with timeline frame
    React.useEffect(() => {
        Object.values(videosRef.current).forEach(video => {
            if (!video) return;
            const duration = video.duration || 1;
            const targetTime = (frame / fps) % duration;
            if (isPlaying) {
                if (video.paused) video.play().catch(e => console.warn('Video autoplay prevented', e));
                // Allow a larger drift threshold during playback to avoid decoding stutters
                if (Math.abs(video.currentTime - targetTime) > 0.5) {
                    video.currentTime = targetTime;
                }
            } else {
                if (!video.paused) video.pause();
                if (Math.abs(video.currentTime - targetTime) > 0.05) {
                    video.currentTime = targetTime;
                }
            }
        });

        Object.entries(audiosRef.current).forEach(([id, audio]) => {
            if (!audio) return;
            const obj = objects.find(o => o.id === id);
            if (!obj) return;
            
            const startFrame = obj.startFrame || 0;
            const durationFrames = obj.durationFrames || (fps * 10);
            const endFrame = startFrame + durationFrames;
            
            if (obj.volume !== undefined) {
                audio.volume = obj.volume;
            }

            const targetTime = Math.max(0, (frame - startFrame) / fps);

            // Play logic based on frame boundaries
            if (frame >= startFrame && frame < endFrame) {
                if (isPlaying) {
                    if (audio.paused) audio.play().catch(e => console.warn('Audio autoplay prevented', e));
                    if (Math.abs(audio.currentTime - targetTime) > 0.5) {
                        audio.currentTime = targetTime;
                    }
                } else {
                    if (!audio.paused) audio.pause();
                    if (Math.abs(audio.currentTime - targetTime) > 0.05) {
                        audio.currentTime = targetTime;
                    }
                }
            } else {
                if (!audio.paused) audio.pause();
            }
        });
    }, [frame, isPlaying, fps, objects]);

    // Custom Active Camera Controls
    React.useEffect(() => {
        if (!activeCameraId || !rendererRef.current) return;
        const canvas = rendererRef.current.domElement;

        let isDragging = false;
        let dragMode = null;
        let prevX = 0, prevY = 0;
        let prevTouchDist = 0;
        let touchMode = null;
        
        const sensitivity = { look: 0.004, pan: 0.015, zoom: 0.02 };

        const getCamData = () => {
            const camObj = latestObjectsRef.current.find(o => o.id === activeCameraId);
            const cam = sceneCamerasRef.current[activeCameraId];
            return { camObj, cam };
        };

        const applyUpdate = (newPos, newRot, camObj, save = false) => {
            const updates = { position: newPos, rotation: newRot };
            if (camObj.keyframes && Object.keys(camObj.keyframes).length > 0) {
                 updates.keyframes = {
                     ...camObj.keyframes,
                     [frameRef.current]: {
                         position: newPos,
                         rotation: newRot,
                         scale: camObj.scale
                     }
                 };
            }
            updateObject(activeCameraId, updates, !save);
        };

        const handleMovement = (deltaX, deltaY, mode) => {
            const { camObj, cam } = getCamData();
            if (!camObj || !cam) return;
            
            const newPos = [...camObj.position];
            const newRot = [...camObj.rotation];

            if (mode === 'look') {
                const euler = new THREE.Euler(
                    camObj.rotation[0] * Math.PI/180,
                    camObj.rotation[1] * Math.PI/180,
                    camObj.rotation[2] * Math.PI/180,
                    'YXZ'
                );
                euler.y -= deltaX * sensitivity.look;
                euler.x -= deltaY * sensitivity.look;
                euler.x = Math.max(-Math.PI/2, Math.min(Math.PI/2, euler.x));
                
                newRot[0] = euler.x * 180/Math.PI;
                newRot[1] = euler.y * 180/Math.PI;
                newRot[2] = euler.z * 180/Math.PI;
            } else if (mode === 'pan') {
                const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
                const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
                
                const move = new THREE.Vector3()
                    .addScaledVector(right, -deltaX * sensitivity.pan)
                    .addScaledVector(up, deltaY * sensitivity.pan);
                
                newPos[0] += move.x;
                newPos[1] += move.y;
                newPos[2] += move.z;
            }
            applyUpdate(newPos, newRot, camObj);
        };

        const onPointerDown = (e) => {
            if (e.button === 0) dragMode = 'look'; // Left click looks around (more intuitive)
            else if (e.button === 2) dragMode = 'pan'; // Right click pans
            else return;
            
            isDragging = true;
            prevX = e.clientX;
            prevY = e.clientY;
            
            // Attach to document to ensure we don't lose the drag if mouse leaves canvas fast
            document.addEventListener('pointermove', onPointerMove);
            document.addEventListener('pointerup', onPointerUp);
            document.addEventListener('pointercancel', onPointerUp);
        };

        const onPointerMove = (e) => {
            if (!isDragging) return;
            const deltaX = e.clientX - prevX;
            const deltaY = e.clientY - prevY;
            prevX = e.clientX;
            prevY = e.clientY;
            handleMovement(deltaX, deltaY, dragMode);
        };

        const onPointerUp = (e) => {
            if (isDragging) {
                isDragging = false;
                dragMode = null;
                document.removeEventListener('pointermove', onPointerMove);
                document.removeEventListener('pointerup', onPointerUp);
                document.removeEventListener('pointercancel', onPointerUp);
                
                // trigger history save
                const { camObj } = getCamData();
                if (camObj) applyUpdate(camObj.position, camObj.rotation, camObj, true);
            }
        };

        const onWheel = (e) => {
            e.preventDefault();
            const { camObj, cam } = getCamData();
            if (!camObj || !cam) return;

            const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
            const move = new THREE.Vector3().addScaledVector(forward, -e.deltaY * sensitivity.zoom);
            
            const newPos = [
                camObj.position[0] + move.x,
                camObj.position[1] + move.y,
                camObj.position[2] + move.z
            ];
            applyUpdate(newPos, camObj.rotation, camObj);
        };

        const onContextMenu = (e) => { e.preventDefault(); };

        const onTouchStart = (e) => {
            e.preventDefault();
            if (e.touches.length === 1) {
                touchMode = 'look';
                prevX = e.touches[0].clientX;
                prevY = e.touches[0].clientY;
            } else if (e.touches.length === 2) {
                touchMode = 'pan_zoom';
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                prevTouchDist = Math.sqrt(dx*dx + dy*dy);
                prevX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
                prevY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
            }
        };

        const onTouchMove = (e) => {
            e.preventDefault();
            if (!touchMode) return;

            if (touchMode === 'look' && e.touches.length === 1) {
                const deltaX = e.touches[0].clientX - prevX;
                const deltaY = e.touches[0].clientY - prevY;
                prevX = e.touches[0].clientX;
                prevY = e.touches[0].clientY;
                handleMovement(deltaX, deltaY, 'look');
            } else if (touchMode === 'pan_zoom' && e.touches.length === 2) {
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                const dist = Math.sqrt(dx*dx + dy*dy);
                
                const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
                const cy = (e.touches[0].clientY + e.touches[1].clientY) / 2;

                const deltaX = cx - prevX;
                const deltaY = cy - prevY;
                const deltaDist = dist - prevTouchDist;

                prevX = cx;
                prevY = cy;
                prevTouchDist = dist;

                handleMovement(deltaX, deltaY, 'pan');
                
                const { camObj, cam } = getCamData();
                if (camObj && cam && Math.abs(deltaDist) > 1) {
                    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
                    const move = new THREE.Vector3().addScaledVector(forward, deltaDist * sensitivity.zoom * 0.5);
                    const newPos = [
                        camObj.position[0] + move.x,
                        camObj.position[1] + move.y,
                        camObj.position[2] + move.z
                    ];
                    applyUpdate(newPos, camObj.rotation, camObj);
                }
            }
        };

        const onTouchEnd = (e) => {
            e.preventDefault();
            if (e.touches.length === 0) {
                touchMode = null;
                // trigger history save
                const { camObj } = getCamData();
                if (camObj) applyUpdate(camObj.position, camObj.rotation, camObj, true);
            }
            else if (e.touches.length === 1) {
                touchMode = 'look';
                prevX = e.touches[0].clientX;
                prevY = e.touches[0].clientY;
            }
        };

        canvas.addEventListener('pointerdown', onPointerDown);
        canvas.addEventListener('wheel', onWheel, { passive: false });
        canvas.addEventListener('contextmenu', onContextMenu);
        canvas.addEventListener('touchstart', onTouchStart, { passive: false });
        canvas.addEventListener('touchmove', onTouchMove, { passive: false });
        canvas.addEventListener('touchend', onTouchEnd, { passive: false });
        canvas.addEventListener('touchcancel', onTouchEnd, { passive: false });

        return () => {
            canvas.removeEventListener('pointerdown', onPointerDown);
            canvas.removeEventListener('wheel', onWheel);
            canvas.removeEventListener('contextmenu', onContextMenu);
            canvas.removeEventListener('touchstart', onTouchStart);
            canvas.removeEventListener('touchmove', onTouchMove);
            canvas.removeEventListener('touchend', onTouchEnd);
            canvas.removeEventListener('touchcancel', onTouchEnd);
            
            // Clean up document listeners just in case
            document.removeEventListener('pointermove', onPointerMove);
            document.removeEventListener('pointerup', onPointerUp);
            document.removeEventListener('pointercancel', onPointerUp);
        };
    }, [activeCameraId, updateObject]);

    return (
        <div className="flex-1 relative bg-dark-900" data-name="Viewport" data-file="components/Viewport.js">
            {/* Mobile Add Tools (Vertical Left) */}
            <div className="lg:hidden absolute top-2 left-2 flex flex-col gap-1 z-10 pointer-events-auto bg-dark-800/90 backdrop-blur border border-dark-700 rounded p-1 shadow-lg max-h-[80vh] overflow-y-auto scrollbar-none">
                <button onClick={() => addObject('Cube')} className="p-1.5 hover:bg-dark-700 rounded text-gray-300" title="Cube"><div className="icon-box text-sm"></div></button>
                <button onClick={() => addObject('Sphere')} className="p-1.5 hover:bg-dark-700 rounded text-gray-300" title="Sphere"><div className="icon-circle text-sm"></div></button>
                <button onClick={() => addObject('Plane')} className="p-1.5 hover:bg-dark-700 rounded text-gray-300" title="Plane"><div className="icon-square text-sm"></div></button>
                <button onClick={() => addObject('Cylinder')} className="p-1.5 hover:bg-dark-700 rounded text-gray-300" title="Cylinder"><div className="icon-cylinder text-sm"></div></button>
                <div className="w-full h-px bg-dark-600 my-1"></div>
                <button onClick={() => addObject('Camera')} className="p-1.5 hover:bg-dark-700 rounded text-gray-300" title="Camera"><div className="icon-camera text-sm"></div></button>
                <button onClick={() => addObject('Light')} className="p-1.5 hover:bg-dark-700 rounded text-gray-300" title="Light"><div className="icon-sun text-sm"></div></button>
                <button onClick={() => document.getElementById('mobile-video-upload').click()} className="p-1.5 hover:bg-dark-700 rounded text-gray-300" title="Video"><div className="icon-video text-sm"></div></button>
                <button onClick={() => addObject('Text')} className="p-1.5 hover:bg-dark-700 rounded text-gray-300" title="Text"><div className="icon-type text-sm"></div></button>
                <button onClick={() => document.getElementById('audio-upload-input').click()} className="p-1.5 hover:bg-dark-700 rounded text-gray-300" title="Audio"><div className="icon-music text-sm"></div></button>
                <input type="file" id="mobile-video-upload" onChange={handleVideoUpload} accept="video/mp4,video/webm" className="hidden" />
            </div>

            {/* Active Camera Indicator */}
            {activeCameraId && (
                <div className="absolute top-2 right-2 lg:top-4 lg:left-4 flex flex-col gap-2 pointer-events-none z-10">
                    <div className="bg-dark-900/90 backdrop-blur-md text-[10px] lg:text-xs px-2 py-1 lg:px-3 lg:py-1.5 rounded-md border border-primary text-primary pointer-events-auto shadow-lg flex items-center gap-1.5 font-medium">
                        <div className="icon-camera text-xs lg:text-sm"></div> 
                        <span className="hidden sm:inline">{`Camera View: ${objects.find(o => o.id === activeCameraId)?.name}`}</span>
                        <span className="sm:hidden">Cam</span>
                    </div>
                </div>
            )}
            
            {/* Transform Space Toggle */}
            <div className="absolute bottom-[140px] left-1/2 -translate-x-1/2 lg:bottom-auto lg:top-4 flex gap-2 pointer-events-none z-10">
                <div className="bg-dark-900/90 backdrop-blur rounded border border-dark-700 pointer-events-auto shadow-lg flex overflow-hidden">
                    <button 
                        onClick={() => setSpace('world')} 
                        className={`px-3 py-1 text-xs hover:bg-dark-700 transition-colors ${space === 'world' ? 'text-primary bg-dark-700' : 'text-gray-400'}`}
                    >
                        World
                    </button>
                    <button 
                        onClick={() => setSpace('local')} 
                        className={`px-3 py-1 text-xs hover:bg-dark-700 transition-colors ${space === 'local' ? 'text-primary bg-dark-700' : 'text-gray-400'}`}
                    >
                        Local
                    </button>
                </div>
            </div>

            <div className="absolute bottom-[140px] right-2 lg:bottom-auto lg:top-4 lg:right-4 flex flex-col gap-2 pointer-events-none z-10">
                <div className="bg-dark-900/90 backdrop-blur rounded border border-dark-700 pointer-events-auto shadow-lg flex flex-col overflow-hidden">
                    <button onClick={() => setTransformMode('translate')} className={`p-2 hover:bg-dark-700 hover:text-white ${transformMode === 'translate' ? 'text-primary' : 'text-gray-400'}`} title="Move (W)"><div className="icon-move"></div></button>
                    <button onClick={() => setTransformMode('rotate')} className={`p-2 hover:bg-dark-700 hover:text-white border-t border-dark-700 ${transformMode === 'rotate' ? 'text-primary' : 'text-gray-400'}`} title="Rotate (E)"><div className="icon-rotate-cw"></div></button>
                    <button onClick={() => setTransformMode('scale')} className={`p-2 hover:bg-dark-700 hover:text-white border-t border-dark-700 ${transformMode === 'scale' ? 'text-primary' : 'text-gray-400'}`} title="Scale (R)"><div className="icon-maximize"></div></button>
                </div>
            </div>

            <div ref={containerRef} className="w-full h-full outline-none"></div>
        </div>
    );
}