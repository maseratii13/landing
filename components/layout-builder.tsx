'use client'

import { useState, useCallback } from 'react'
import {
  DndContext,
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { 
  GripVertical, 
  Trash2, 
  Copy, 
  Check,
  Smartphone
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { BLOCK_ICONS, LineIcon, TelegramIcon } from '@/components/icons'
import { BLOCK_CATEGORIES, BLOCK_LABELS, type Block, type BlockType } from '@/lib/types'
import { defaultBlocks } from '@/lib/mock-data'

interface LayoutBuilderProps {
  initialBlocks?: Block[]
  onSave?: (blocks: Block[]) => void
  onBlocksChange?: (blocks: Block[], immediate?: boolean) => void
}

// Draggable palette item
function PaletteBlock({ type }: { type: BlockType }) {
  const Icon = BLOCK_ICONS[type]
  
  return (
    <div
      className="flex items-center gap-2 p-2 rounded-md bg-secondary/50 hover:bg-secondary cursor-grab text-sm"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('blockType', type)
      }}
    >
      <Icon className="w-4 h-4 text-muted-foreground" />
      <span>{BLOCK_LABELS[type]}</span>
    </div>
  )
}

// Sortable block on canvas
function SortableBlock({ 
  block, 
  isSelected, 
  onSelect, 
  onDelete, 
  onDuplicate 
}: { 
  block: Block
  isSelected: boolean
  onSelect: () => void
  onDelete: () => void
  onDuplicate: () => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const Icon = BLOCK_ICONS[block.type]

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'relative group',
        isDragging && 'opacity-50'
      )}
    >
      <div
        className={cn(
          'rounded-lg border-2 transition-colors cursor-pointer',
          isSelected 
            ? 'border-primary bg-primary/5' 
            : 'border-transparent hover:border-border bg-card'
        )}
        onClick={onSelect}
      >
        {/* Drag handle */}
        <div 
          className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-full pr-1 opacity-0 group-hover:opacity-100 transition-opacity"
          {...attributes}
          {...listeners}
        >
          <div className="p-1 rounded bg-secondary cursor-grab">
            <GripVertical className="w-4 h-4 text-muted-foreground" />
          </div>
        </div>

        {/* Actions */}
        <div className="absolute right-2 top-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-6 w-6"
            onClick={(e) => { e.stopPropagation(); onDuplicate() }}
          >
            <Copy className="w-3 h-3" />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-6 w-6 text-destructive hover:text-destructive"
            onClick={(e) => { e.stopPropagation(); onDelete() }}
          >
            <Trash2 className="w-3 h-3" />
          </Button>
        </div>

        {/* Block Preview */}
        <BlockPreview block={block} />
      </div>
    </div>
  )
}

// Block preview renderer
function BlockPreview({ block }: { block: Block }) {
  const content = block.content as Record<string, unknown>
  
  switch (block.type) {
    case 'hero':
      return (
        <div className="p-4 text-center">
          <h2 className="text-lg font-semibold text-foreground">
            {(content.title as string) || 'หัวข้อหลัก'}
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {(content.subtitle as string) || 'คำอธิบายย่อย'}
          </p>
        </div>
      )
    
    case 'subheading':
      return (
        <div className="p-4">
          <h3 className="text-base font-medium text-foreground">
            {(content.text as string) || 'หัวข้อรอง'}
          </h3>
        </div>
      )
    
    case 'text':
      return (
        <div className="p-4">
          <p className="text-sm text-muted-foreground">
            {(content.text as string) || 'ข้อความ...'}
          </p>
        </div>
      )
    
    case 'benefits':
      const items = (content.items as string[]) || ['ข้อดี 1', 'ข้อดี 2', 'ข้อดี 3']
      return (
        <div className="p-4 space-y-2">
          {items.slice(0, 4).map((item, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <Check className="w-4 h-4 text-green-500" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      )
    
    case 'stats':
      return (
        <div className="p-4 grid grid-cols-3 gap-2 text-center">
          {[1, 2, 3].map(i => (
            <div key={i}>
              <div className="text-lg font-bold text-foreground">100+</div>
              <div className="text-xs text-muted-foreground">สถิติ {i}</div>
            </div>
          ))}
        </div>
      )
    
    case 'image':
      return (
        <div className="p-4">
          <div className="aspect-video bg-muted rounded-lg flex items-center justify-center">
            <span className="text-sm text-muted-foreground">รูปภาพ</span>
          </div>
        </div>
      )
    
    case 'video':
      return (
        <div className="p-4">
          <div className="aspect-video bg-muted rounded-lg flex items-center justify-center">
            <span className="text-sm text-muted-foreground">วิดีโอ</span>
          </div>
        </div>
      )
    
    case 'gallery':
      return (
        <div className="p-4 grid grid-cols-3 gap-2">
          {[1, 2, 3].map(i => (
            <div key={i} className="aspect-square bg-muted rounded-lg" />
          ))}
        </div>
      )
    
    case 'divider':
      return (
        <div className="py-6 px-4">
          <div className="border-t" />
        </div>
      )
    
    case 'contact-buttons':
      return (
        <div className="p-4 space-y-2">
          <Button className="w-full bg-[#06C755] hover:bg-[#06C755]/90 text-white">
            <LineIcon className="w-5 h-5 mr-2" />
            Add LINE
          </Button>
          <Button className="w-full bg-[#2AABEE] hover:bg-[#2AABEE]/90 text-white">
            <TelegramIcon className="w-5 h-5 mr-2" />
            Telegram
          </Button>
        </div>
      )
    
    case 'single-button':
      return (
        <div className="p-4">
          <Button className="w-full">
            {(content.label as string) || 'ปุ่ม'}
          </Button>
        </div>
      )
    
    case 'call-button':
      return (
        <div className="p-4">
          <Button variant="outline" className="w-full">
            โทร {(content.phone as string) || '0XX-XXX-XXXX'}
          </Button>
        </div>
      )
    
    case 'social-icons':
      return (
        <div className="p-4 flex justify-center gap-4">
          {['FB', 'IG', 'TT', 'YT'].map(icon => (
            <div key={icon} className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs">
              {icon}
            </div>
          ))}
        </div>
      )
    
    case 'trust-review':
      return (
        <div className="p-4 text-center">
          <div className="text-2xl mb-1">⭐⭐⭐⭐⭐</div>
          <p className="text-sm text-muted-foreground">&quot;รีวิวสั้นๆ&quot;</p>
        </div>
      )
    
    case 'customer-review':
      return (
        <div className="p-4 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-muted" />
            <div>
              <div className="text-sm font-medium">ลูกค้า</div>
              <div className="text-xs text-muted-foreground">⭐⭐⭐⭐⭐</div>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">&quot;รีวิวลูกค้า...&quot;</p>
        </div>
      )
    
    case 'partner-logos':
      return (
        <div className="p-4 grid grid-cols-4 gap-2">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="aspect-square bg-muted rounded-lg" />
          ))}
        </div>
      )
    
    case 'faq':
      return (
        <div className="p-4 space-y-2">
          <div className="text-sm font-medium">คำถามที่พบบ่อย</div>
          <div className="text-xs text-muted-foreground">Q: คำถาม 1?</div>
          <div className="text-xs text-muted-foreground">Q: คำถาม 2?</div>
        </div>
      )
    
    case 'countdown':
      return (
        <div className="p-4 text-center">
          <div className="text-sm text-muted-foreground mb-1">หมดเขตใน</div>
          <div className="text-xl font-bold font-mono">23:59:59</div>
        </div>
      )
    
    default:
      return (
        <div className="p-4 text-center text-sm text-muted-foreground">
          {BLOCK_LABELS[block.type]}
        </div>
      )
  }
}

// Block inspector/editor
function BlockInspector({ 
  block, 
  onUpdate 
}: { 
  block: Block | null
  onUpdate: (block: Block) => void 
}) {
  if (!block) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
        เลือก block เพื่อแก้ไข
      </div>
    )
  }

  const content = block.content as Record<string, unknown>

  const updateContent = (key: string, value: unknown) => {
    onUpdate({
      ...block,
      content: { ...content, [key]: value }
    })
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-medium text-foreground">{BLOCK_LABELS[block.type]}</h3>
        <p className="text-xs text-muted-foreground">แก้ไขเนื้อหา block</p>
      </div>

      {block.type === 'hero' && (
        <>
          <div className="space-y-2">
            <Label>หัวข้อหลัก</Label>
            <Input
              value={(content.title as string) || ''}
              onChange={(e) => updateContent('title', e.target.value)}
              placeholder="หัวข้อหลัก"
            />
          </div>
          <div className="space-y-2">
            <Label>คำอธิบายย่อย</Label>
            <Input
              value={(content.subtitle as string) || ''}
              onChange={(e) => updateContent('subtitle', e.target.value)}
              placeholder="คำอธิบายย่อย"
            />
          </div>
        </>
      )}

      {(block.type === 'subheading' || block.type === 'text') && (
        <div className="space-y-2">
          <Label>ข้อความ</Label>
          <Textarea
            value={(content.text as string) || ''}
            onChange={(e) => updateContent('text', e.target.value)}
            placeholder="ข้อความ..."
            rows={4}
          />
        </div>
      )}

      {block.type === 'benefits' && (
        <div className="space-y-2">
          <Label>รายการจุดเด่น (บรรทัดละข้อ)</Label>
          <Textarea
            value={((content.items as string[]) || []).join('\n')}
            onChange={(e) => updateContent('items', e.target.value.split('\n').filter(Boolean))}
            placeholder="จุดเด่น 1&#10;จุดเด่น 2&#10;จุดเด่น 3"
            rows={6}
          />
        </div>
      )}

      {block.type === 'contact-buttons' && (
        <>
          <div className="space-y-2">
            <Label>LINE URL</Label>
            <Input
              value={(content.lineUrl as string) || ''}
              onChange={(e) => updateContent('lineUrl', e.target.value)}
              placeholder="https://line.me/ti/p/@xxx"
            />
          </div>
          <div className="space-y-2">
            <Label>Telegram URL</Label>
            <Input
              value={(content.telegramUrl as string) || ''}
              onChange={(e) => updateContent('telegramUrl', e.target.value)}
              placeholder="https://t.me/xxx"
            />
          </div>
        </>
      )}

      {block.type === 'single-button' && (
        <>
          <div className="space-y-2">
            <Label>ข้อความปุ่ม</Label>
            <Input
              value={(content.label as string) || ''}
              onChange={(e) => updateContent('label', e.target.value)}
              placeholder="ปุ่ม"
            />
          </div>
          <div className="space-y-2">
            <Label>URL</Label>
            <Input
              value={(content.url as string) || ''}
              onChange={(e) => updateContent('url', e.target.value)}
              placeholder="https://..."
            />
          </div>
        </>
      )}

      {block.type === 'call-button' && (
        <div className="space-y-2">
          <Label>เบอร์โทร</Label>
          <Input
            value={(content.phone as string) || ''}
            onChange={(e) => updateContent('phone', e.target.value)}
            placeholder="0XX-XXX-XXXX"
          />
        </div>
      )}

      {block.type === 'image' && (
        <div className="space-y-2">
          <Label>URL รูปภาพ</Label>
          <Input
            value={(content.src as string) || ''}
            onChange={(e) => updateContent('src', e.target.value)}
            placeholder="https://..."
          />
          <Label>Alt Text</Label>
          <Input
            value={(content.alt as string) || ''}
            onChange={(e) => updateContent('alt', e.target.value)}
            placeholder="คำอธิบายรูป"
          />
        </div>
      )}

      {block.type === 'video' && (
        <div className="space-y-2">
          <Label>URL วิดีโอ (YouTube/Vimeo)</Label>
          <Input
            value={(content.url as string) || ''}
            onChange={(e) => updateContent('url', e.target.value)}
            placeholder="https://youtube.com/watch?v=..."
          />
        </div>
      )}
    </div>
  )
}

export function LayoutBuilder({ initialBlocks, onSave, onBlocksChange }: LayoutBuilderProps) {
  const [blocks, setBlocks] = useState<Block[]>(initialBlocks || defaultBlocks)
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [isSaved, setIsSaved] = useState(true)

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const selectedBlock = blocks.find(b => b.id === selectedBlockId) || null

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveId(null)

    if (over && active.id !== over.id) {
      setBlocks((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id)
        const newIndex = items.findIndex((i) => i.id === over.id)
        const newBlocks = arrayMove(items, oldIndex, newIndex).map((b, i) => ({ ...b, order: i }))
        setIsSaved(false)
        onBlocksChange?.(newBlocks, false)
        return newBlocks
      })
    }
  }

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    const blockType = e.dataTransfer.getData('blockType') as BlockType
    if (!blockType) return

    // Generate a proper UUID for the block
    const newBlockId = typeof crypto !== 'undefined' && crypto.randomUUID 
      ? `block-${crypto.randomUUID()}`
      : `block-${Math.random().toString(36).substr(2, 9)}`

    const newBlock: Block = {
      id: newBlockId,
      type: blockType,
      content: {},
      order: blocks.length,
    }

    const newBlocks = [...blocks, newBlock]
    setBlocks(newBlocks)
    setSelectedBlockId(newBlock.id)
    setIsSaved(false)
    onBlocksChange?.(newBlocks, true)
  }, [blocks, onBlocksChange])

  const handleDelete = (id: string) => {
    const newBlocks = blocks.filter(b => b.id !== id)
    setBlocks(newBlocks)
    if (selectedBlockId === id) setSelectedBlockId(null)
    setIsSaved(false)
    onBlocksChange?.(newBlocks, true)
  }

  const handleDuplicate = (id: string) => {
    const block = blocks.find(b => b.id === id)
    if (!block) return

    const newBlock: Block = {
      ...block,
      id: `block-${Date.now()}`,
      order: blocks.length,
    }

    const newBlocks = [...blocks, newBlock]
    setBlocks(newBlocks)
    setSelectedBlockId(newBlock.id)
    setIsSaved(false)
    onBlocksChange?.(newBlocks, true)
  }

  const handleUpdateBlock = (updatedBlock: Block) => {
    const newBlocks = blocks.map(b => b.id === updatedBlock.id ? updatedBlock : b)
    setBlocks(newBlocks)
    setIsSaved(false)
    onBlocksChange?.(newBlocks, false)
  }

  const handleSave = () => {
    onSave?.(blocks)
    setIsSaved(true)
  }

  const activeBlock = blocks.find(b => b.id === activeId)

  return (
    <div className="flex h-[calc(100vh-4rem)] dark bg-background text-foreground">
      {/* Left Palette */}
      <div className="w-56 border-r bg-card flex flex-col">
        <div className="p-3 border-b">
          <h3 className="font-medium text-sm">Blocks</h3>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-3 space-y-4">
            {/* Content */}
            <div>
              <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">Content</p>
              <div className="space-y-1">
                {BLOCK_CATEGORIES.content.map(type => (
                  <PaletteBlock key={type} type={type} />
                ))}
              </div>
            </div>

            {/* Media */}
            <div>
              <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">Media</p>
              <div className="space-y-1">
                {BLOCK_CATEGORIES.media.map(type => (
                  <PaletteBlock key={type} type={type} />
                ))}
              </div>
            </div>

            {/* Social */}
            <div>
              <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">Social/Contact</p>
              <div className="space-y-1">
                {BLOCK_CATEGORIES.social.map(type => (
                  <PaletteBlock key={type} type={type} />
                ))}
              </div>
            </div>

            {/* Trust */}
            <div>
              <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">Trust</p>
              <div className="space-y-1">
                {BLOCK_CATEGORIES.trust.map(type => (
                  <PaletteBlock key={type} type={type} />
                ))}
              </div>
            </div>
          </div>
        </ScrollArea>
      </div>

      {/* Center Canvas */}
      <div className="flex-1 bg-muted/30 overflow-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Smartphone className="w-4 h-4" />
            Mobile Preview (440px)
          </div>
          <div className="flex items-center gap-2">
            {isSaved ? (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Check className="w-3 h-3" /> บันทึกแล้ว
              </span>
            ) : (
              <Button size="sm" onClick={handleSave}>
                บันทึก
              </Button>
            )}
          </div>
        </div>

        {/* Mobile frame */}
        <div 
          className="mx-auto bg-background rounded-2xl border-4 border-border shadow-2xl overflow-hidden"
          style={{ width: 440, minHeight: 600 }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
        >
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={blocks.map(b => b.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="p-4 space-y-2 min-h-[500px]">
                {blocks.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-muted-foreground text-sm border-2 border-dashed rounded-lg">
                    ลาก block มาวางที่นี่
                  </div>
                ) : (
                  blocks.map((block) => (
                    <SortableBlock
                      key={block.id}
                      block={block}
                      isSelected={selectedBlockId === block.id}
                      onSelect={() => setSelectedBlockId(block.id)}
                      onDelete={() => handleDelete(block.id)}
                      onDuplicate={() => handleDuplicate(block.id)}
                    />
                  ))
                )}
              </div>
            </SortableContext>

            <DragOverlay>
              {activeBlock ? (
                <Card className="opacity-80">
                  <BlockPreview block={activeBlock} />
                </Card>
              ) : null}
            </DragOverlay>
          </DndContext>
        </div>
      </div>

      {/* Right Inspector */}
      <div className="w-72 border-l bg-card flex flex-col">
        <div className="p-3 border-b">
          <h3 className="font-medium text-sm">Inspector</h3>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-4">
            <BlockInspector 
              block={selectedBlock} 
              onUpdate={handleUpdateBlock}
            />
          </div>
        </ScrollArea>
      </div>
    </div>
  )
}
