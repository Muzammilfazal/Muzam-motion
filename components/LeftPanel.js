function LeftPanel() {
    const { objects, selectedId, setSelectedId, addObject, updateObject, activeMobilePanel } = React.useContext(SceneContext);
    const fileInputRef = React.useRef(null);
    const [uploadTargetId, setUploadTargetId] = React.useState(null);
    const [editingId, setEditingId] = React.useState(null);
    const [pos, setPos] = React.useState({ x: 16, y: 16 });
    const [size, setSize] = React.useState({ w: 224, h: Math.min(600, window.innerHeight * 0.8) });

    const videoInputRef = React.useRef(null);

    const handlePointerDown = (e) => {
        if (e.target.closest('button') || e.target.closest('input')) return;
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

    const handleTextureUpload = (e) => {
        const file = e.target.files[0];
        if (!file || !uploadTargetId) return;
        const url = URL.createObjectURL(file);
        updateObject(uploadTargetId, { textureUrl: url, transparent: true });
        e.target.value = null; // reset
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

            if (dir.includes('e')) newW = Math.max(200, Math.min(800, startW + deltaX));
            if (dir.includes('s')) newH = Math.max(300, Math.min(window.innerHeight - startY - 16, startH + deltaY));
            if (dir.includes('w')) {
                const maxW = Math.min(800, startW + startX);
                newW = Math.max(200, Math.min(maxW, startW - deltaX));
                if (newW > 200 && newW < maxW) newX = startX + deltaX;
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

    const handleVideoUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        addObject('Video', { videoUrl: url, name: file.name, transparent: true });
        e.target.value = null; // reset
    };

    return (
        <div 
            className={`panel-bg flex-col shrink-0 absolute z-30 rounded-xl shadow-2xl border border-dark-600 ${activeMobilePanel === 'left' ? 'flex' : 'hidden lg:flex'}`} 
            style={{ left: `${pos.x}px`, top: `${pos.y}px`, width: `${size.w}px`, height: `${size.h}px` }}
            data-name="LeftPanel" data-file="components/LeftPanel.js"
        >
            <div 
                className="flex items-center justify-center p-2 border-b border-dark-700 cursor-grab active:cursor-grabbing bg-dark-800/50 rounded-t-xl select-none shrink-0"
                onPointerDown={handlePointerDown}
            >
                <div className="w-10 h-1 bg-dark-600 rounded-full"></div>
            </div>

            <div className="block p-4 border-b border-dark-700 shrink-0">
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Add Shape</h3>
                <div className="flex gap-2 mb-3 overflow-x-auto pb-2 scrollbar-thin">
                    <button onClick={() => addObject('Cube')} className="bg-dark-700 hover:bg-dark-600 text-xs py-1.5 px-3 rounded flex items-center gap-1.5 transition-colors whitespace-nowrap">
                        <div className="icon-box"></div> Cube
                    </button>
                    <button onClick={() => addObject('Sphere')} className="bg-dark-700 hover:bg-dark-600 text-xs py-1.5 px-3 rounded flex items-center gap-1.5 transition-colors whitespace-nowrap">
                        <div className="icon-circle"></div> Sphere
                    </button>
                    <button onClick={() => addObject('Plane')} className="bg-dark-700 hover:bg-dark-600 text-xs py-1.5 px-3 rounded flex items-center gap-1.5 transition-colors whitespace-nowrap">
                        <div className="icon-square"></div> Plane
                    </button>
                    <button onClick={() => addObject('Cylinder')} className="bg-dark-700 hover:bg-dark-600 text-xs py-1.5 px-3 rounded flex items-center gap-1.5 transition-colors whitespace-nowrap">
                        <div className="icon-cylinder"></div> Cylinder
                    </button>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2">
                    <button onClick={() => addObject('Camera')} className="bg-dark-700 hover:bg-dark-600 text-sm py-2 rounded flex items-center justify-center gap-2 transition-colors border border-dark-600">
                        <div className="icon-camera text-lg"></div> Camera
                    </button>
                    <button onClick={() => addObject('Light')} className="bg-dark-700 hover:bg-dark-600 text-sm py-2 rounded flex items-center justify-center gap-2 transition-colors border border-dark-600">
                        <div className="icon-sun text-lg"></div> Light
                    </button>
                    <button onClick={() => videoInputRef.current.click()} className="col-span-2 bg-dark-700 hover:bg-dark-600 text-sm py-2 rounded flex items-center justify-center gap-2 transition-colors border border-dark-600">
                        <div className="icon-video text-lg"></div> Add Video
                    </button>
                    <button onClick={() => addObject('Text')} className="col-span-2 bg-dark-700 hover:bg-dark-600 text-sm py-2 rounded flex items-center justify-center gap-2 transition-colors border border-dark-600">
                        <div className="icon-type text-lg"></div> Add Text
                    </button>
                    <button onClick={() => document.getElementById('audio-upload-input').click()} className="col-span-2 bg-dark-700 hover:bg-dark-600 text-sm py-2 rounded flex items-center justify-center gap-2 transition-colors border border-dark-600">
                        <div className="icon-music text-lg"></div> Add Audio
                    </button>
                    <input type="file" ref={videoInputRef} onChange={handleVideoUpload} accept="video/mp4,video/webm" className="hidden" />
                    <input type="file" id="audio-upload-input" onChange={(e) => {
                        const file = e.target.files[0];
                        if (file) addObject('Audio', { audioUrl: URL.createObjectURL(file), name: file.name });
                        e.target.value = null;
                    }} accept="audio/*,video/*" className="hidden" />
                </div>
            </div>

            <div className="p-4 flex-1 overflow-y-auto relative">
                <input type="file" ref={fileInputRef} onChange={handleTextureUpload} accept="image/*" className="hidden" />
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 flex items-center justify-between">
                    Hierarchy
                    <span className="bg-dark-600 px-2 py-0.5 rounded text-[10px]">{objects.length}</span>
                </h3>
                <div className="flex flex-col gap-1">
                    {objects.map(obj => (
                        <div 
                            key={obj.id}
                            onClick={() => setSelectedId(obj.id)}
                            className={`px-3 py-2 text-sm rounded cursor-pointer flex items-center gap-2 transition-colors ${selectedId === obj.id ? 'bg-primary text-white' : 'hover:bg-dark-700 text-gray-300'}`}
                        >
                            <div className={`icon-${obj.type === 'Cube' ? 'box' : obj.type === 'Sphere' ? 'circle' : obj.type === 'Plane' ? 'square' : obj.type === 'Camera' ? 'camera' : obj.type === 'Model' ? 'box' : obj.type === 'Text' ? 'type' : obj.type === 'Audio' ? 'music' : 'cylinder'} text-xs opacity-70`} onDoubleClick={() => setEditingId(obj.id)}></div>
                            {editingId === obj.id ? (
                                <input 
                                    autoFocus
                                    className="flex-1 bg-dark-900 border border-primary px-1 text-sm text-white outline-none rounded"
                                    defaultValue={obj.name}
                                    onBlur={(e) => { updateObject(obj.id, { name: e.target.value }); setEditingId(null); }}
                                    onKeyDown={(e) => { if(e.key === 'Enter') { updateObject(obj.id, { name: e.target.value }); setEditingId(null); } }}
                                />
                            ) : (
                                <span className="truncate flex-1" onDoubleClick={() => setEditingId(obj.id)}>{obj.name}</span>
                            )}
                            <button onClick={(e) => { e.stopPropagation(); setEditingId(obj.id); }} className="text-gray-500 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity" title="Rename"><div className="icon-pencil text-[10px]"></div></button>
                            {['Cube', 'Sphere', 'Plane', 'Cylinder', 'Model', 'Text'].includes(obj.type) && (
                                <button 
                                    onClick={(e) => { e.stopPropagation(); setUploadTargetId(obj.id); fileInputRef.current.click(); }}
                                    className="bg-blue-500 hover:bg-blue-600 text-white text-[9px] px-1.5 py-0.5 rounded shadow-sm flex items-center gap-1"
                                    title="Add Texture"
                                >
                                    <div className="icon-image text-[10px]"></div> Add
                                </button>
                            )}
                            {!obj.visible && <div className="icon-eye-off text-xs opacity-50 ml-1"></div>}
                        </div>
                    ))}
                    {objects.length === 0 && (
                        <div className="text-center text-sm text-gray-500 py-4">Scene is empty</div>
                    )}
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
