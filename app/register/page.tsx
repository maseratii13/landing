import Link from 'next/link'
import { AppBackground } from '@/components/admin/app-background'
import { BrandMark } from '@/components/admin/brand-mark'
import { Button } from '@/components/ui/button'

export default function RegisterPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center p-6">
      <AppBackground />
      <div className="panel-glass relative z-10 w-full max-w-sm animate-admin-in p-8 text-center">
        <BrandMark size="md" className="mb-6 justify-center" />
        <h1 className="font-display text-2xl text-foreground">สมัครสมาชิก</h1>
        <p className="mt-2 text-sm text-muted-foreground">ฟีเจอร์นี้ยังไม่พร้อมใช้งาน</p>
        <Button variant="outline" asChild className="mt-8 w-full rounded-full border-border/60">
          <Link href="/login">กลับไปหน้าเข้าสู่ระบบ</Link>
        </Button>
      </div>
    </div>
  )
}
