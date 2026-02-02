'use client'

import { useEffect, useRef, useState } from 'react'
import { fabric } from 'fabric'
import {
  Pen,
  Type,
  Circle,
  Square,
  Eraser,
  Trash2,
  Download,
  Play,
  Pause,
  RotateCcw,
  Image as ImageIcon
} from 'lucide-react'

interface DrawAction {
  type: 'path' | 'text' | 'shape' | 'image'
  object: fabric.Object
  duration: number
  points?: Array<{ x: number; y: number }>
}

export default function WhiteboardEditor() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fabricCanvasRef = useRef<fabric.Canvas | null>(null)
  const [tool, setTool] = useState<'pen' | 'text' | 'circle' | 'rectangle' | 'eraser'>('pen')
  const [color, setColor] = useState('#000000')
  const [brushSize, setBrushSize] = useState(3)
  const [isDrawing, setIsDrawing] = useState(false)
  const [drawActions, setDrawActions] = useState<DrawAction[]>([])
  const [isAnimating, setIsAnimating] = useState(false)
  const [animationProgress, setAnimationProgress] = useState(0)
  const animationRef = useRef<number | null>(null)
  const currentPathRef = useRef<fabric.Path | null>(null)
  const pathPointsRef = useRef<Array<{ x: number; y: number }>>([])

  useEffect(() => {
    if (!canvasRef.current) return

    const canvas = new fabric.Canvas(canvasRef.current, {
      width: 1280,
      height: 720,
      backgroundColor: '#ffffff',
      isDrawingMode: false,
    })

    fabricCanvasRef.current = canvas

    canvas.on('mouse:down', handleMouseDown)
    canvas.on('mouse:move', handleMouseMove)
    canvas.on('mouse:up', handleMouseUp)

    return () => {
      canvas.dispose()
    }
  }, [])

  useEffect(() => {
    const canvas = fabricCanvasRef.current
    if (!canvas) return

    if (tool === 'pen') {
      canvas.isDrawingMode = false
      canvas.selection = false
    } else if (tool === 'eraser') {
      canvas.isDrawingMode = false
      canvas.selection = true
    } else if (tool === 'text') {
      canvas.isDrawingMode = false
      canvas.selection = true
    } else {
      canvas.isDrawingMode = false
      canvas.selection = false
    }
  }, [tool])

  const handleMouseDown = (e: fabric.IEvent) => {
    const canvas = fabricCanvasRef.current
    if (!canvas || !e.pointer) return

    setIsDrawing(true)
    const pointer = canvas.getPointer(e.e)

    if (tool === 'pen') {
      pathPointsRef.current = [{ x: pointer.x, y: pointer.y }]
      const path = new fabric.Path(`M ${pointer.x} ${pointer.y}`, {
        stroke: color,
        strokeWidth: brushSize,
        fill: '',
        selectable: false,
      })
      currentPathRef.current = path
      canvas.add(path)
    } else if (tool === 'text') {
      const text = new fabric.IText('Text', {
        left: pointer.x,
        top: pointer.y,
        fill: color,
        fontSize: 24,
        fontFamily: 'Arial',
      })
      canvas.add(text)
      canvas.setActiveObject(text)
      setDrawActions([...drawActions, {
        type: 'text',
        object: text,
        duration: 1000
      }])
    } else if (tool === 'circle') {
      const circle = new fabric.Circle({
        left: pointer.x,
        top: pointer.y,
        radius: 50,
        fill: '',
        stroke: color,
        strokeWidth: brushSize,
      })
      canvas.add(circle)
      setDrawActions([...drawActions, {
        type: 'shape',
        object: circle,
        duration: 1500
      }])
    } else if (tool === 'rectangle') {
      const rect = new fabric.Rect({
        left: pointer.x,
        top: pointer.y,
        width: 100,
        height: 60,
        fill: '',
        stroke: color,
        strokeWidth: brushSize,
      })
      canvas.add(rect)
      setDrawActions([...drawActions, {
        type: 'shape',
        object: rect,
        duration: 1500
      }])
    } else if (tool === 'eraser') {
      const target = canvas.findTarget(e.e, false)
      if (target) {
        canvas.remove(target)
        setDrawActions(drawActions.filter(action => action.object !== target))
      }
    }
  }

  const handleMouseMove = (e: fabric.IEvent) => {
    const canvas = fabricCanvasRef.current
    if (!canvas || !isDrawing || !e.pointer || tool !== 'pen') return

    const pointer = canvas.getPointer(e.e)
    const path = currentPathRef.current

    if (path) {
      pathPointsRef.current.push({ x: pointer.x, y: pointer.y })
      const pathData = pathPointsRef.current
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
        .join(' ')

      path.set({ path: new fabric.Path(pathData).path as any })
      canvas.renderAll()
    }
  }

  const handleMouseUp = () => {
    const canvas = fabricCanvasRef.current
    if (!canvas || !isDrawing) return

    setIsDrawing(false)

    if (tool === 'pen' && currentPathRef.current) {
      const points = [...pathPointsRef.current]
      const duration = Math.max(1000, points.length * 20)

      setDrawActions([...drawActions, {
        type: 'path',
        object: currentPathRef.current,
        duration,
        points,
      }])

      currentPathRef.current = null
      pathPointsRef.current = []
    }
  }

  const animatePath = (
    canvas: fabric.Canvas,
    points: Array<{ x: number; y: number }>,
    strokeColor: string,
    strokeWidth: number,
    duration: number,
    onComplete: () => void
  ) => {
    const startTime = Date.now()
    const tempPath = new fabric.Path(`M ${points[0].x} ${points[0].y}`, {
      stroke: strokeColor,
      strokeWidth,
      fill: '',
      selectable: false,
    })
    canvas.add(tempPath)

    const animate = () => {
      const elapsed = Date.now() - startTime
      const progress = Math.min(elapsed / duration, 1)
      const currentIndex = Math.floor(progress * points.length)

      if (currentIndex > 0 && currentIndex < points.length) {
        const pathData = points
          .slice(0, currentIndex + 1)
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
          .join(' ')

        tempPath.set({ path: new fabric.Path(pathData).path as any })
        canvas.renderAll()
      }

      if (progress < 1) {
        animationRef.current = requestAnimationFrame(animate)
      } else {
        onComplete()
      }
    }

    animate()
  }

  const playAnimation = async () => {
    const canvas = fabricCanvasRef.current
    if (!canvas || isAnimating) return

    setIsAnimating(true)
    setAnimationProgress(0)
    canvas.clear()
    canvas.backgroundColor = '#ffffff'
    canvas.renderAll()

    for (let i = 0; i < drawActions.length; i++) {
      const action = drawActions[i]
      setAnimationProgress(((i + 1) / drawActions.length) * 100)

      await new Promise<void>((resolve) => {
        if (action.type === 'path' && action.points) {
          animatePath(
            canvas,
            action.points,
            (action.object as fabric.Path).stroke as string,
            (action.object as fabric.Path).strokeWidth as number,
            action.duration,
            resolve
          )
        } else {
          const clonedObject = fabric.util.object.clone(action.object)
          clonedObject.set({
            opacity: 0,
            scaleX: 0.5,
            scaleY: 0.5,
          })
          canvas.add(clonedObject)

          clonedObject.animate(
            { opacity: 1, scaleX: 1, scaleY: 1 },
            {
              duration: action.duration,
              onChange: canvas.renderAll.bind(canvas),
              onComplete: resolve,
            }
          )
        }
      })
    }

    setIsAnimating(false)
    setAnimationProgress(0)
  }

  const stopAnimation = () => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }
    setIsAnimating(false)
    setAnimationProgress(0)
    resetCanvas()
  }

  const resetCanvas = () => {
    const canvas = fabricCanvasRef.current
    if (!canvas) return

    canvas.clear()
    canvas.backgroundColor = '#ffffff'

    drawActions.forEach(action => {
      canvas.add(action.object)
    })

    canvas.renderAll()
  }

  const clearCanvas = () => {
    const canvas = fabricCanvasRef.current
    if (!canvas) return

    canvas.clear()
    canvas.backgroundColor = '#ffffff'
    canvas.renderAll()
    setDrawActions([])
  }

  const exportVideo = () => {
    const canvas = fabricCanvasRef.current
    if (!canvas) return

    const link = document.createElement('a')
    link.download = 'whiteboard-animation.png'
    link.href = canvas.toDataURL()
    link.click()
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const canvas = fabricCanvasRef.current
    if (!canvas || !e.target.files || !e.target.files[0]) return

    const file = e.target.files[0]
    const reader = new FileReader()

    reader.onload = (event) => {
      const imgUrl = event.target?.result as string
      fabric.Image.fromURL(imgUrl, (img) => {
        img.scale(0.5)
        canvas.add(img)
        canvas.renderAll()
        setDrawActions([...drawActions, {
          type: 'image',
          object: img,
          duration: 1500
        }])
      })
    }

    reader.readAsDataURL(file)
  }

  return (
    <div className="flex flex-col h-screen bg-gray-900">
      <div className="flex items-center justify-between px-6 py-4 bg-gray-800 border-b border-gray-700">
        <h1 className="text-2xl font-bold text-white">Whiteboard Animation Studio</h1>

        <div className="flex items-center gap-4">
          <button
            onClick={isAnimating ? stopAnimation : playAnimation}
            disabled={drawActions.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors"
          >
            {isAnimating ? (
              <>
                <Pause size={20} />
                <span>Stop</span>
              </>
            ) : (
              <>
                <Play size={20} />
                <span>Play Animation</span>
              </>
            )}
          </button>

          {isAnimating && (
            <div className="flex items-center gap-2">
              <div className="w-32 h-2 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all duration-200"
                  style={{ width: `${animationProgress}%` }}
                />
              </div>
              <span className="text-sm text-gray-300">{Math.round(animationProgress)}%</span>
            </div>
          )}

          <button
            onClick={resetCanvas}
            className="p-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
            title="Reset Canvas"
          >
            <RotateCcw size={20} />
          </button>

          <button
            onClick={clearCanvas}
            className="p-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            title="Clear All"
          >
            <Trash2 size={20} />
          </button>

          <button
            onClick={exportVideo}
            className="p-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            title="Export as Image"
          >
            <Download size={20} />
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-20 bg-gray-800 border-r border-gray-700 flex flex-col items-center py-6 gap-4">
          <button
            onClick={() => setTool('pen')}
            className={`p-3 rounded-lg transition-colors ${
              tool === 'pen' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
            title="Pen Tool"
          >
            <Pen size={24} />
          </button>

          <button
            onClick={() => setTool('text')}
            className={`p-3 rounded-lg transition-colors ${
              tool === 'text' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
            title="Text Tool"
          >
            <Type size={24} />
          </button>

          <button
            onClick={() => setTool('circle')}
            className={`p-3 rounded-lg transition-colors ${
              tool === 'circle' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
            title="Circle Tool"
          >
            <Circle size={24} />
          </button>

          <button
            onClick={() => setTool('rectangle')}
            className={`p-3 rounded-lg transition-colors ${
              tool === 'rectangle' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
            title="Rectangle Tool"
          >
            <Square size={24} />
          </button>

          <button
            onClick={() => setTool('eraser')}
            className={`p-3 rounded-lg transition-colors ${
              tool === 'eraser' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
            title="Eraser Tool"
          >
            <Eraser size={24} />
          </button>

          <label className="p-3 bg-gray-700 text-gray-300 hover:bg-gray-600 rounded-lg cursor-pointer transition-colors">
            <ImageIcon size={24} />
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
          </label>

          <div className="mt-8 flex flex-col items-center gap-2">
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-12 h-12 rounded-lg cursor-pointer border-2 border-gray-600"
              title="Color Picker"
            />

            <input
              type="range"
              min="1"
              max="20"
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-12 h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
              title="Brush Size"
              style={{
                writingMode: 'vertical-lr' as any,
                WebkitAppearance: 'slider-vertical' as any,
              }}
            />
            <span className="text-xs text-gray-400">{brushSize}px</span>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center p-8 bg-gray-900">
          <div className="shadow-2xl" style={{ width: '1280px', height: '720px' }}>
            <canvas ref={canvasRef} />
          </div>
        </div>
      </div>
    </div>
  )
}
