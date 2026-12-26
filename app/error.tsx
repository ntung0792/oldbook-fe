"use client";

export default function ErrorPage() {
  return (
    <div className="message" role="alert">
      <h1>Trang tạm thời chưa mở được</h1>
      <p>Hệ thống đang gặp trục trặc. Bạn vui lòng thử lại sau ít phút.</p>
      <button className="button" onClick={() => window.location.reload()}>Thử lại</button>
    </div>
  );
}
