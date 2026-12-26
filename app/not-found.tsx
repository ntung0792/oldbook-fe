import Link from "next/link";

export default function NotFound() {
  return (
    <div className="message">
      <h1>Không tìm thấy trang này</h1>
      <p>Cuốn sách có thể đã được gỡ, hoặc địa chỉ chưa đúng.</p>
      <Link href="/" className="button">Xem kho sách</Link>
    </div>
  );
}
