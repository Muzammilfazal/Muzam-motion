function RightPanel() {
    const { objects, selectedId, updateObject, deleteObject, frame, activeCameraId, setActiveCameraId, activeMobilePanel } = React.useContext(SceneContext);
    const moveIntervalRef = React.useRef(null);
    const [size, setSize] = React.useState({ w: 288, h: Math.min(600, window.innerHeight * 0.8) });
    const [pos, setPos] = React.useState({ x: Math.max(16, window.innerWidth - 288 - 16), y: 16 });

    React.useEffect(() => {
        const handleResize = () => setPos(p => ({ ...p, x: Math.max(16, Math.min(p.x, window.innerWidth - size.w - 16)) }));
        window.addEventListener('resize', handleResize);
        return () => {
            window.removeEventListener('resize', handleResize);
            if (moveIntervalRef.current) clearInterval(moveIntervalRef.current);
        };
    }, []);

    const fileInputRef = React.useRef(null);
    const videoInputRef = React.useRef(null);
    const fontInputRef = React.useRef(null);

    const handlePointerDown = (e) => {
        if (e.target.closest('button') || e.target.closest('input') || e.target.closest('select')) return;
        const startX = e.clientX - pos.x;
        const startY = e.clientY - pos.y;
        
        const onPointerMove = (ev) => {
            setPos({
                x: Math.max(0, Math.min(window.innerWidth - size.w, ev.clientX - startX)),
                y: Math.max(0, Math.min(window.innerHeight - 100, ev.clientY - startY))
            });
        };
        const onPointerUp = () => {
            document.removeEventListener('pointermove', onPointerMove);
            document.removeEventListener('pointerup', onPointerUp);
        };
        document.addEventListener('pointermove', onPointerMove);
        document.addEventListener('pointerup', onPointerUp);
    };

    const handleResizeStart = (e, dir) => {
        e.stopPropagation();
        const startClientX = e.clientX;
        const startClientY = e.clientY;
        const startW = size.w;
        const startH = size.h;
        const startX = pos.x;
        const startY = pos.y;

        const onMove = (ev) => {
            const deltaX = ev.clientX - startClientX;
            const deltaY = ev.clientY - startClientY;

            let newW = startW;
            let newH = startH;
            let newX = startX;
            let newY = startY;

            if (dir.includes('e')) newW = Math.max(250, Math.min(800, startW + deltaX));
            if (dir.includes('s')) newH = Math.max(300, Math.min(window.innerHeight - startY - 16, startH + deltaY));
            if (dir.includes('w')) {
                const maxW = Math.min(800, startW + startX);
                newW = Math.max(250, Math.min(maxW, startW - deltaX));
                if (newW > 250 && newW < maxW) newX = startX + deltaX;
            }
            if (dir.includes('n')) {
                const maxH = Math.min(window.innerHeight - 16, startH + startY);
                newH = Math.max(300, Math.min(maxH, startH - deltaY));
                if (newH > 300 && newH < maxH) newY = startY + deltaY;
            }

            setSize({ w: newW, h: newH });
            setPos({ x: newX, y: newY });
        };

        const onUp = () => {
            document.removeEventListener('pointermove', onMove);
            document.removeEventListener('pointerup', onUp);
        };
        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', onUp);
    };

    const handleFontUpload = (e) => {
        const file = e.target.files[0];
        if (!file || !selectedId) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const json = JSON.parse(ev.target.result);
                updateObject(selectedId, { fontData: json });
            } catch(err) {
                alert("Invalid font file. Please upload a valid Three.js typeface JSON file.");
            }
        };
        reader.readAsText(file);
        e.target.value = null; // reset
    };

    const selectedObj = objects.find(o => o.id === selectedId);
    if (!selectedObj) {
        return (
            <div 
                className={`panel-bg flex-col items-center justify-center text-gray-500 text-sm shrink-0 absolute z-30 rounded-xl shadow-2xl border border-dark-600 ${activeMobilePanel === 'right' ? 'flex' : 'hidden lg:flex'}`}
                style={{ left: `${pos.x}px`, top: `${pos.y}px`, width: `${size.w}px`, height: `${size.h}px` }}
            >
                <div 
                    className="flex w-full items-center justify-center p-2 border-b border-dark-700 cursor-grab active:cursor-grabbing bg-dark-800/50 rounded-t-xl select-none absolute top-0"
                    onPointerDown={handlePointerDown}
                >
                    <div className="w-10 h-1 bg-dark-600 rounded-full"></div>
                </div>
                <div className="mt-8">Select an object</div>
                
                {/* Resize Handles */}
                <div className="absolute top-0 left-0 right-0 h-1.5 cursor-n-resize z-40" onPointerDown={(e) => handleResizeStart(e, 'n')}></div>
                <div className="absolute bottom-0 left-0 right-0 h-1.5 cursor-s-resize z-40" onPointerDown={(e) => handleResizeStart(e, 's')}></div>
                <div className="absolute top-0 bottom-0 left-0 w-1.5 cursor-w-resize z-40" onPointerDown={(e) => handleResizeStart(e, 'w')}></div>
                <div className="absolute top-0 bottom-0 right-0 w-1.5 cursor-e-resize z-40" onPointerDown={(e) => handleResizeStart(e, 'e')}></div>
                
                <div className="absolute top-0 left-0 w-3 h-3 cursor-nw-resize z-50" onPointerDown={(e) => handleResizeStart(e, 'nw')}></div>
                <div className="absolute top-0 right-0 w-3 h-3 cursor-ne-resize z-50" onPointerDown={(e) => handleResizeStart(e, 'ne')}></div>
                <div className="absolute bottom-0 left-0 w-3 h-3 cursor-sw-resize z-50" onPointerDown={(e) => handleResizeStart(e, 'sw')}></div>
                <div 
                    className="absolute bottom-0 right-0 w-4 h-4 cursor-se-resize z-50 flex items-end justify-end p-0.5 opacity-50 hover:opacity-100"
                    onPointerDown={(e) => handleResizeStart(e, 'se')}
                >
                    <svg viewBox="0 0 10 10" className="w-2.5 h-2.5 text-gray-400"><path d="M10 0v10H0L10 0z" fill="currentColor"/></svg>
                </div>
            </div>
        );
    }

    const handleChange = (prop, index, value) => {
        const numVal = parseFloat(value) || 0;
        const newArr = [...selectedObj[prop]];
        newArr[index] = numVal;
        
        const updates = { [prop]: newArr };
        
        // Auto Keyframe system: triggers if object already has at least one keyframe
        if (selectedObj.keyframes && Object.keys(selectedObj.keyframes).length > 0) {
            updates.keyframes = {
                ...selectedObj.keyframes,
                [frame]: {
                    position: prop === 'position' ? newArr : [...selectedObj.position],
                    rotation: prop === 'rotation' ? newArr : [...selectedObj.rotation],
                    scale: prop === 'scale' ? newArr : [...selectedObj.scale]
                }
            };
        }
        
        updateObject(selectedId, updates, true); // skip history during rapid input typing
    };

    const handleBlur = () => {
        // Save to history once user finishes typing
        updateObject(selectedId, {});
    };

    const handleLocalCameraMove = (action, amount, saveHistory = false) => {
        if (!window.THREE) return;
        const cam = new THREE.PerspectiveCamera();
        cam.position.set(...selectedObj.position);
        cam.rotation.set(
            selectedObj.rotation[0] * Math.PI/180,
            selectedObj.rotation[1] * Math.PI/180,
            selectedObj.rotation[2] * Math.PI/180,
            'YXZ'
        );

        if (action === 'zoom') cam.translateZ(-amount);
        if (action === 'panX') cam.translateX(amount);
        if (action === 'panY') cam.translateY(amount);
        if (action === 'lookX') cam.rotateX(amount * Math.PI/180);
        if (action === 'lookY') cam.rotateY(amount * Math.PI/180);

        const newPos = [cam.position.x, cam.position.y, cam.position.z];
        const euler = new THREE.Euler().setFromQuaternion(cam.quaternion, 'YXZ');
        const newRot = [
            euler.x * 180/Math.PI,
            euler.y * 180/Math.PI,
            euler.z * 180/Math.PI
        ];

        const updates = { position: newPos, rotation: newRot };

        if (selectedObj.keyframes && Object.keys(selectedObj.keyframes).length > 0) {
            updates.keyframes = {
                ...selectedObj.keyframes,
                [frame]: {
                    position: newPos,
                    rotation: newRot,
                    scale: selectedObj.scale
                }
            };
        }

        updateObject(selectedId, updates, !saveHistory);
    };

    const startMove = (action, amount) => {
        if (moveIntervalRef.current) clearInterval(moveIntervalRef.current);
        handleLocalCameraMove(action, amount); // immediate feedback
        moveIntervalRef.current = setInterval(() => handleLocalCameraMove(action, amount), 50);
    };

    const stopMove = (action) => {
        if (moveIntervalRef.current) {
            clearInterval(moveIntervalRef.current);
            moveIntervalRef.current = null;
            handleLocalCameraMove(action, 0, true); // save history at end
        }
    };

    const CameraControls = () => (
        <div className="mb-6 bg-dark-900 border border-dark-700 rounded-md p-3 select-none">
            <h4 className="text-xs font-semibold text-primary uppercase tracking-wider mb-3 flex items-center gap-2">
                <div className="icon-camera"></div> Camera Controls
            </h4>
            
            {/* Zoom Control */}
            <div className="mb-4">
                <span className="text-[10px] text-gray-500 uppercase block mb-1">Zoom (Dolly)</span>
                <div className="flex gap-1">
                    <button 
                        onPointerDown={() => startMove('zoom', -0.2)}
                        onPointerUp={() => stopMove('zoom')}
                        onPointerLeave={() => stopMove('zoom')}
                        className="flex-1 bg-dark-800 hover:bg-dark-700 border border-dark-600 rounded py-1.5 flex justify-center text-gray-400 hover:text-white"
                    >
                        <div className="icon-minus text-sm pointer-events-none"></div>
                    </button>
                    <button 
                        onPointerDown={() => startMove('zoom', 0.2)}
                        onPointerUp={() => stopMove('zoom')}
                        onPointerLeave={() => stopMove('zoom')}
                        className="flex-1 bg-dark-800 hover:bg-dark-700 border border-dark-600 rounded py-1.5 flex justify-center text-gray-400 hover:text-white"
                    >
                        <div className="icon-plus text-sm pointer-events-none"></div>
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
                {/* Pan Controls */}
                <div>
                    <span className="text-[10px] text-gray-500 uppercase block mb-1 text-center">Pan</span>
                    <div className="grid grid-cols-3 grid-rows-3 gap-1 max-w-[90px] mx-auto">
                        <div></div>
                        <button 
                            onPointerDown={() => startMove('panY', 0.1)}
                            onPointerUp={() => stopMove('panY')}
                            onPointerLeave={() => stopMove('panY')}
                            className="bg-dark-800 hover:bg-dark-700 border border-dark-600 rounded flex items-center justify-center p-1"
                        ><div className="icon-chevron-up text-xs pointer-events-none"></div></button>
                        <div></div>
                        
                        <button 
                            onPointerDown={() => startMove('panX', -0.1)}
                            onPointerUp={() => stopMove('panX')}
                            onPointerLeave={() => stopMove('panX')}
                            className="bg-dark-800 hover:bg-dark-700 border border-dark-600 rounded flex items-center justify-center p-1"
                        ><div className="icon-chevron-left text-xs pointer-events-none"></div></button>
                        <div className="flex items-center justify-center text-[10px] text-gray-600 icon-move"></div>
                        <button 
                            onPointerDown={() => startMove('panX', 0.1)}
                            onPointerUp={() => stopMove('panX')}
                            onPointerLeave={() => stopMove('panX')}
                            className="bg-dark-800 hover:bg-dark-700 border border-dark-600 rounded flex items-center justify-center p-1"
                        ><div className="icon-chevron-right text-xs pointer-events-none"></div></button>
                        
                        <div></div>
                        <button 
                            onPointerDown={() => startMove('panY', -0.1)}
                            onPointerUp={() => stopMove('panY')}
                            onPointerLeave={() => stopMove('panY')}
                            className="bg-dark-800 hover:bg-dark-700 border border-dark-600 rounded flex items-center justify-center p-1"
                        ><div className="icon-chevron-down text-xs pointer-events-none"></div></button>
                        <div></div>
                    </div>
                </div>

                {/* Look Controls */}
                <div>
                    <span className="text-[10px] text-gray-500 uppercase block mb-1 text-center">Look</span>
                    <div className="grid grid-cols-3 grid-rows-3 gap-1 max-w-[90px] mx-auto">
                        <div></div>
                        <button 
                            onPointerDown={() => startMove('lookX', 2)}
                            onPointerUp={() => stopMove('lookX')}
                            onPointerLeave={() => stopMove('lookX')}
                            className="bg-dark-800 hover:bg-dark-700 border border-dark-600 rounded flex items-center justify-center p-1 text-primary"
                        ><div className="icon-chevron-up text-xs pointer-events-none"></div></button>
                        <div></div>
                        
                        <button 
                            onPointerDown={() => startMove('lookY', 2)}
                            onPointerUp={() => stopMove('lookY')}
                            onPointerLeave={() => stopMove('lookY')}
                            className="bg-dark-800 hover:bg-dark-700 border border-dark-600 rounded flex items-center justify-center p-1 text-primary"
                        ><div className="icon-chevron-left text-xs pointer-events-none"></div></button>
                        <div className="flex items-center justify-center text-[10px] text-gray-600 icon-eye"></div>
                        <button 
                            onPointerDown={() => startMove('lookY', -2)}
                            onPointerUp={() => stopMove('lookY')}
                            onPointerLeave={() => stopMove('lookY')}
                            className="bg-dark-800 hover:bg-dark-700 border border-dark-600 rounded flex items-center justify-center p-1 text-primary"
                        ><div className="icon-chevron-right text-xs pointer-events-none"></div></button>
                        
                        <div></div>
                        <button 
                            onPointerDown={() => startMove('lookX', -2)}
                            onPointerUp={() => stopMove('lookX')}
                            onPointerLeave={() => stopMove('lookX')}
                            className="bg-dark-800 hover:bg-dark-700 border border-dark-600 rounded flex items-center justify-center p-1 text-primary"
                        ><div className="icon-chevron-down text-xs pointer-events-none"></div></button>
                        <div></div>
                    </div>
                </div>
            </div>
            
            <div className="mt-3 text-[9px] text-gray-500 text-center uppercase tracking-wide">
                Press & Hold to move
            </div>
        </div>
    );

    const Vector3Input = ({ label, prop }) => (
        <div className="mb-5">
            <span className="label-sm">{label}</span>
            <div className="grid grid-cols-3 gap-2">
                <div className="flex items-center bg-dark-900 rounded-md border border-dark-700 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary overflow-hidden transition-shadow">
                    <div className="bg-red-500/10 text-red-400 text-xs font-bold px-2 py-1.5 h-full flex items-center border-r border-dark-700 select-none">X</div>
                    <input type="number" value={selectedObj[prop][0]} onChange={e => handleChange(prop, 0, e.target.value)} onBlur={handleBlur} className="w-full bg-transparent text-sm px-2 py-1.5 outline-none font-mono" step="0.1" />
                </div>
                <div className="flex items-center bg-dark-900 rounded-md border border-dark-700 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary overflow-hidden transition-shadow">
                    <div className="bg-green-500/10 text-green-400 text-xs font-bold px-2 py-1.5 h-full flex items-center border-r border-dark-700 select-none">Y</div>
                    <input type="number" value={selectedObj[prop][1]} onChange={e => handleChange(prop, 1, e.target.value)} onBlur={handleBlur} className="w-full bg-transparent text-sm px-2 py-1.5 outline-none font-mono" step="0.1" />
                </div>
                <div className="flex items-center bg-dark-900 rounded-md border border-dark-700 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary overflow-hidden transition-shadow">
                    <div className="bg-blue-500/10 text-blue-400 text-xs font-bold px-2 py-1.5 h-full flex items-center border-r border-dark-700 select-none">Z</div>
                    <input type="number" value={selectedObj[prop][2]} onChange={e => handleChange(prop, 2, e.target.value)} onBlur={handleBlur} className="w-full bg-transparent text-sm px-2 py-1.5 outline-none font-mono" step="0.1" />
                </div>
            </div>
        </div>
    );

    return (
        <div 
            className={`panel-bg flex-col shrink-0 absolute z-30 rounded-xl shadow-2xl border border-dark-600 ${activeMobilePanel === 'right' ? 'flex' : 'hidden lg:flex'}`} 
            style={{ left: `${pos.x}px`, top: `${pos.y}px`, width: `${size.w}px`, height: `${size.h}px` }}
            data-name="RightPanel" data-file="components/RightPanel.js"
        >
            <div 
                className="flex items-center justify-center p-2 border-b border-dark-700 cursor-grab active:cursor-grabbing bg-dark-800/50 rounded-t-xl select-none shrink-0"
                onPointerDown={handlePointerDown}
            >
                <div className="w-10 h-1 bg-dark-600 rounded-full"></div>
            </div>

            <div className="p-5 border-b border-dark-700 flex items-center justify-between bg-dark-800/80 sticky top-0 z-10 backdrop-blur shrink-0">
                <input 
                    type="text" 
                    value={selectedObj.name} 
                    onChange={e => updateObject(selectedId, { name: e.target.value })}
                    className="bg-transparent font-semibold text-lg focus:outline-none focus:text-primary transition-colors w-3/4"
                />
                <button onClick={() => updateObject(selectedId, { visible: !selectedObj.visible })} className="p-1.5 rounded-md hover:bg-dark-700 text-gray-400 hover:text-white transition-colors">
                    <div className={selectedObj.visible ? "icon-eye" : "icon-eye-off"}></div>
                </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 scrollbar-thin">
                {selectedObj.type === 'Camera' && (
                    <div className="mb-6">
                        <button 
                            onClick={() => setActiveCameraId(activeCameraId === selectedId ? null : selectedId)}
                            className={`w-full py-2.5 rounded-md text-sm font-medium flex items-center justify-center gap-2 transition-all shadow-sm ${activeCameraId === selectedId ? 'bg-primary text-white shadow-primary/20' : 'bg-dark-700 hover:bg-dark-600 text-gray-200 hover:text-white'}`}
                        >
                            <div className="icon-camera"></div> 
                            {activeCameraId === selectedId ? 'Exit Camera View' : 'Look Through Camera'}
                        </button>
                    </div>
                )}

                {selectedObj.type === 'Light' && (
                    <div className="mb-6 bg-dark-900 border border-dark-700 rounded-md p-3">
                        <h4 className="text-xs font-semibold text-yellow-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                            <div className="icon-sun"></div> Light Settings
                        </h4>
                        <div className="space-y-3">
                            <div>
                                <span className="text-[10px] text-gray-400 uppercase block mb-1">Type</span>
                                <select 
                                    value={selectedObj.lightType || 'point'} 
                                    onChange={e => updateObject(selectedId, { lightType: e.target.value })}
                                    className="w-full bg-dark-800 border border-dark-600 rounded px-2 py-1 text-xs text-white outline-none"
                                >
                                    <option value="point">Point Light</option>
                                    <option value="directional">Directional (Sun)</option>
                                    <option value="ambient">Ambient</option>
                                </select>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] text-gray-400 uppercase">Color</span>
                                <input type="color" value={selectedObj.color || '#ffffff'} onChange={e => updateObject(selectedId, { color: e.target.value })} className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0" />
                            </div>
                            <div>
                                <div className="flex justify-between mb-1">
                                    <span className="text-[10px] text-gray-400 uppercase">Intensity</span>
                                    <span className="text-[10px] text-gray-500">{selectedObj.intensity !== undefined ? selectedObj.intensity : 1}</span>
                                </div>
                                <input type="range" min="0" max="5" step="0.1" value={selectedObj.intensity !== undefined ? selectedObj.intensity : 1} onChange={e => updateObject(selectedId, { intensity: parseFloat(e.target.value) })} className="w-full accent-yellow-500" />
                            </div>
                            {selectedObj.lightType === 'point' && (
                                <div>
                                    <div className="flex justify-between mb-1">
                                        <span className="text-[10px] text-gray-400 uppercase">Distance</span>
                                        <span className="text-[10px] text-gray-500">{selectedObj.distance !== undefined ? selectedObj.distance : 10}</span>
                                    </div>
                                    <input type="range" min="1" max="100" step="1" value={selectedObj.distance !== undefined ? selectedObj.distance : 10} onChange={e => updateObject(selectedId, { distance: parseFloat(e.target.value) })} className="w-full accent-yellow-500" />
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {selectedObj.type === 'Audio' && (
                    <div className="mb-6 bg-dark-900 border border-dark-700 rounded-md p-3">
                        <h4 className="text-xs font-semibold text-primary uppercase tracking-wider mb-3 flex items-center gap-2">
                            <div className="icon-music"></div> Audio Settings
                        </h4>
                        <div className="space-y-3">
                            <div>
                                <div className="flex justify-between mb-1">
                                    <span className="text-[10px] text-gray-400 uppercase">Volume</span>
                                    <span className="text-[10px] text-gray-500">{selectedObj.volume !== undefined ? selectedObj.volume : 1}</span>
                                </div>
                                <input type="range" min="0" max="1" step="0.05" value={selectedObj.volume !== undefined ? selectedObj.volume : 1} onChange={e => updateObject(selectedId, { volume: parseFloat(e.target.value) })} className="w-full accent-primary" />
                            </div>
                        </div>
                    </div>
                )}

                {selectedObj.type === 'Camera' && (
                    <>
                        <CameraControls />
                        <div className="mb-6 bg-dark-900 border border-dark-700 rounded-md p-3">
                            <h4 className="text-xs font-semibold text-yellow-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                                <div className="icon-sun"></div> Scene Default Lighting
                            </h4>
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] text-gray-400 uppercase">Ambient Color</span>
                                    <input type="color" value={selectedObj.ambientColor || '#ffffff'} onChange={e => updateObject(selectedId, { ambientColor: e.target.value })} className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0" />
                                </div>
                                <div>
                                    <div className="flex justify-between mb-1">
                                        <span className="text-[10px] text-gray-400 uppercase">Ambient Intensity</span>
                                        <span className="text-[10px] text-gray-500">{selectedObj.ambientIntensity !== undefined ? selectedObj.ambientIntensity : 0.6}</span>
                                    </div>
                                    <input type="range" min="0" max="1" step="0.05" value={selectedObj.ambientIntensity !== undefined ? selectedObj.ambientIntensity : 0.6} onChange={e => updateObject(selectedId, { ambientIntensity: parseFloat(e.target.value) })} className="w-full accent-yellow-500" />
                                </div>
                                <div className="h-px w-full bg-dark-700 my-2"></div>
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] text-gray-400 uppercase">Sun Color</span>
                                    <input type="color" value={selectedObj.dirColor || '#ffffff'} onChange={e => updateObject(selectedId, { dirColor: e.target.value })} className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0" />
                                </div>
                                <div>
                                    <div className="flex justify-between mb-1">
                                        <span className="text-[10px] text-gray-400 uppercase">Sun Intensity</span>
                                        <span className="text-[10px] text-gray-500">{selectedObj.dirIntensity !== undefined ? selectedObj.dirIntensity : 0.8}</span>
                                    </div>
                                    <input type="range" min="0" max="2" step="0.05" value={selectedObj.dirIntensity !== undefined ? selectedObj.dirIntensity : 0.8} onChange={e => updateObject(selectedId, { dirIntensity: parseFloat(e.target.value) })} className="w-full accent-yellow-500" />
                                </div>
                            </div>
                        </div>
                    </>
                )}
                
                {selectedObj.type !== 'Audio' && (
                    <>
                        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4 border-b border-dark-700 pb-2">Transform</h3>
                        <Vector3Input label="Position" prop="position" />
                        <Vector3Input label="Rotation" prop="rotation" />
                        <Vector3Input label="Scale" prop="scale" />
                    </>
                )}

                {selectedObj.type === 'Text' && (
                    <div className="mb-6 bg-dark-900 border border-dark-700 rounded-md p-3 mt-4">
                        <h4 className="text-xs font-semibold text-primary uppercase tracking-wider mb-3 flex items-center gap-2">
                            <div className="icon-type"></div> Text Settings
                        </h4>
                        <div className="space-y-3">
                            <div>
                                <span className="text-[10px] text-gray-400 uppercase block mb-1">Content</span>
                                <input 
                                    type="text" 
                                    value={selectedObj.text || ''} 
                                    onChange={e => updateObject(selectedId, { text: e.target.value })}
                                    className="w-full bg-dark-800 border border-dark-600 rounded px-2 py-1.5 text-xs text-white outline-none focus:border-primary"
                                />
                            </div>
                            <div>
                                <div className="flex justify-between mb-1">
                                    <span className="text-[10px] text-gray-400 uppercase">Font Size</span>
                                    <span className="text-[10px] text-gray-500">{selectedObj.fontSize !== undefined ? selectedObj.fontSize : 1}</span>
                                </div>
                                <input type="range" min="0.1" max="5" step="0.1" value={selectedObj.fontSize !== undefined ? selectedObj.fontSize : 1} onChange={e => updateObject(selectedId, { fontSize: parseFloat(e.target.value) })} className="w-full accent-primary" />
                            </div>
                            <div>
                                <div className="flex justify-between mb-1">
                                    <span className="text-[10px] text-gray-400 uppercase">Extrusion Depth</span>
                                    <span className="text-[10px] text-gray-500">{selectedObj.depth !== undefined ? selectedObj.depth : 0.2}</span>
                                </div>
                                <input type="range" min="0.01" max="2" step="0.01" value={selectedObj.depth !== undefined ? selectedObj.depth : 0.2} onChange={e => updateObject(selectedId, { depth: parseFloat(e.target.value) })} className="w-full accent-primary" />
                            </div>
                            <div className="flex items-center gap-2 pt-1">
                                <input type="checkbox" id="bevel-toggle" checked={selectedObj.bevel || false} onChange={e => updateObject(selectedId, { bevel: e.target.checked })} className="accent-primary" />
                                <label htmlFor="bevel-toggle" className="text-xs text-gray-300 select-none cursor-pointer">Enable Bevel</label>
                            </div>
                            <div className="pt-2 border-t border-dark-700 mt-2">
                                <button 
                                    onClick={() => fontInputRef.current.click()}
                                    className="w-full bg-dark-700 hover:bg-dark-600 text-xs py-1.5 rounded flex items-center justify-center gap-1.5 transition-colors"
                                >
                                    <div className="icon-upload text-[10px]"></div> Load Custom Font (.json)
                                </button>
                                <input type="file" ref={fontInputRef} onChange={handleFontUpload} accept=".json" className="hidden" />
                            </div>
                        </div>
                    </div>
                )}

                {['Cube', 'Sphere', 'Plane', 'Cylinder', 'Text', 'Model'].includes(selectedObj.type) && (
                    <>
                        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4 mt-6 border-b border-dark-700 pb-2">Material</h3>
                        
                        <div className="space-y-4 mb-4">
                    <div>
                        <span className="label-sm">Presets</span>
                        <div className="flex gap-2">
                            <button onClick={() => updateObject(selectedId, { roughness: 1, metalness: 0 })} className="flex-1 bg-dark-700 hover:bg-dark-600 text-xs py-1 rounded text-gray-300">Matte</button>
                            <button onClick={() => updateObject(selectedId, { roughness: 0.1, metalness: 0 })} className="flex-1 bg-dark-700 hover:bg-dark-600 text-xs py-1 rounded text-gray-300">Glossy</button>
                            <button onClick={() => updateObject(selectedId, { roughness: 0.2, metalness: 1 })} className="flex-1 bg-dark-700 hover:bg-dark-600 text-xs py-1 rounded text-gray-300">Metallic</button>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <span className="label-sm w-16 mb-0">Color</span>
                        <input 
                            type="color" 
                            value={selectedObj.color} 
                            onChange={e => updateObject(selectedId, { color: e.target.value })}
                            className="w-8 h-8 rounded cursor-pointer bg-transparent border-0 p-0"
                        />
                        <span className="text-xs text-gray-400 uppercase">{selectedObj.color}</span>
                    </div>

                    <div>
                        <div className="flex justify-between mb-1">
                            <span className="label-sm mb-0">Opacity</span>
                            <span className="text-xs text-gray-400">{selectedObj.opacity !== undefined ? selectedObj.opacity : 1}</span>
                        </div>
                        <input 
                            type="range" min="0" max="1" step="0.05" 
                            value={selectedObj.opacity !== undefined ? selectedObj.opacity : 1} 
                            onChange={e => updateObject(selectedId, { opacity: parseFloat(e.target.value), transparent: parseFloat(e.target.value) < 1 })}
                            className="w-full accent-primary"
                        />
                    </div>

                    <div>
                        <div className="flex justify-between mb-1">
                            <span className="label-sm mb-0">Roughness</span>
                            <span className="text-xs text-gray-400">{selectedObj.roughness !== undefined ? selectedObj.roughness : 0.5}</span>
                        </div>
                        <input 
                            type="range" min="0" max="1" step="0.05" 
                            value={selectedObj.roughness !== undefined ? selectedObj.roughness : 0.5} 
                            onChange={e => updateObject(selectedId, { roughness: parseFloat(e.target.value) })}
                            className="w-full accent-primary"
                        />
                    </div>

                    <div>
                        <div className="flex justify-between mb-1">
                            <span className="label-sm mb-0">Metalness</span>
                            <span className="text-xs text-gray-400">{selectedObj.metalness !== undefined ? selectedObj.metalness : 0.1}</span>
                        </div>
                        <input 
                            type="range" min="0" max="1" step="0.05" 
                            value={selectedObj.metalness !== undefined ? selectedObj.metalness : 0.1} 
                            onChange={e => updateObject(selectedId, { metalness: parseFloat(e.target.value) })}
                            className="w-full accent-primary"
                        />
                    </div>
                </div>
                    </>
                )}

                <div className="mt-8 border-t border-dark-700 pt-4">
                    <button 
                        onClick={() => deleteObject(selectedId)}
                        className="w-full py-2 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white rounded text-sm transition-colors flex items-center justify-center gap-2"
                    >
                        <div className="icon-trash"></div> Delete Object
                    </button>
                </div>
            </div>
            
            {/* Resize Handles */}
            <div className="absolute top-0 left-0 right-0 h-1.5 cursor-n-resize z-40" onPointerDown={(e) => handleResizeStart(e, 'n')}></div>
            <div className="absolute bottom-0 left-0 right-0 h-1.5 cursor-s-resize z-40" onPointerDown={(e) => handleResizeStart(e, 's')}></div>
            <div className="absolute top-0 bottom-0 left-0 w-1.5 cursor-w-resize z-40" onPointerDown={(e) => handleResizeStart(e, 'w')}></div>
            <div className="absolute top-0 bottom-0 right-0 w-1.5 cursor-e-resize z-40" onPointerDown={(e) => handleResizeStart(e, 'e')}></div>
            
            <div className="absolute top-0 left-0 w-3 h-3 cursor-nw-resize z-50" onPointerDown={(e) => handleResizeStart(e, 'nw')}></div>
            <div className="absolute top-0 right-0 w-3 h-3 cursor-ne-resize z-50" onPointerDown={(e) => handleResizeStart(e, 'ne')}></div>
            <div className="absolute bottom-0 left-0 w-3 h-3 cursor-sw-resize z-50" onPointerDown={(e) => handleResizeStart(e, 'sw')}></div>
            <div 
                className="absolute bottom-0 right-0 w-4 h-4 cursor-se-resize z-50 flex items-end justify-end p-0.5 opacity-50 hover:opacity-100"
                onPointerDown={(e) => handleResizeStart(e, 'se')}
            >
                <svg viewBox="0 0 10 10" className="w-2.5 h-2.5 text-gray-400"><path d="M10 0v10H0L10 0z" fill="currentColor"/></svg>
            </div>
        </div>
    );
}
