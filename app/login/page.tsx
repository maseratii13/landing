'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AppBackground } from '@/components/admin/app-background'
import { BrandMark } from '@/components/admin/brand-mark'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    const supabase = createClient()
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (authError) {
      if (authError.message.includes('Invalid login')) {
        setError('อีเมลหรือรหัสผ่านไม่ถูกต้อง')
      } else if (authError.message.includes('Email not confirmed')) {
        setError('กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ')
      } else {
        setError('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง')
      }
      return
    }
    router.push('/')
    router.refresh()
  }

  return (
    <div className="relative flex min-h-screen">
      <AppBackground />
      <div className="relative z-10 hidden flex-1 flex-col justify-between p-10 lg:flex">
        <BrandMark size="lg" />
        <div className="max-w-md animate-admin-in">
          <p className="mb-3 text-xs font-medium uppercase tracking-[0.2em] text-primary">Obsidian Signal</p>
          <h1 className="font-display text-5xl leading-[1.05] text-foreground">
            ศูนย์บัญชาการ
            <br />
            แลนดิ้งเพจ
          </h1>
          <p className="mt-4 text-muted-foreground">
            จัดการหน้า ตรวจ compliance ติดตาม conversion — ออกแบบมาเพื่อนักการตลาดที่ยิง Ads จริง
          </p>
        </div>
        <p className="text-xs text-muted-foreground">© LP Manager</p>
      </div>

      <div className="relative z-10 flex flex-1 items-center justify-center p-6">
        <div className="panel-glass w-full max-w-sm animate-admin-in p-8">
          <div className="mb-8 lg:hidden">
            <BrandMark size="md" />
          </div>
          <h2 className="font-display text-2xl text-foreground">เข้าสู่ระบบ</h2>
          <p className="mt-1 text-sm text-muted-foreground">ยินดีต้อนรับกลับ</p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">อีเมล</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                className="rounded-xl border-border/60 bg-secondary/40"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">รหัสผ่าน</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="rounded-xl border-border/60 bg-secondary/40"
                required
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="btn-signal w-full rounded-full" disabled={loading}>
              {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              ยังไม่มีบัญชี?{' '}
              <Link href="/register" className="text-primary hover:underline">
                สมัครสมาชิก
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  )
}
