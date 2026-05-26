import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center p-8">
      <div className="max-w-md text-center space-y-6">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-safety-500 text-white text-2xl font-bold">
          VR
        </div>
        <h1 className="text-3xl font-display font-bold text-steel-900">
          ระบบจองคิวอบรม<br />VR Safety Training
        </h1>
        <p className="text-steel-600">
          พนักงานเปิดผ่าน LINE OA เพื่อจองคิว
        </p>
        <Link
          href="/admin"
          className="inline-block rounded-xl bg-steel-900 text-white px-6 py-3 font-medium hover:bg-steel-700 transition"
        >
          เข้าหน้าผู้ดูแล
        </Link>
      </div>
    </main>
  );
}
