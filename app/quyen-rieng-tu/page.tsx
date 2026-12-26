import type { Metadata } from "next";
import Link from "next/link";
import styles from "../text.module.css";

export const metadata: Metadata = { title: "Quyền riêng tư" };

export default function Privacy() {
  return (
    <article className={styles.text}>
      <h1>Quyền riêng tư</h1>
      <p>Bạn xem và tìm sách mà không cần tài khoản. Trang không dùng công cụ theo dõi hay quảng cáo.</p>

      <h2>Khi bạn trò chuyện với trợ lý tìm sách</h2>
      <ul>
        <li>Trợ lý là AI, có thể trả lời sai. Bạn chỉ gửi được tin nhắn sau khi bấm đồng ý.</li>
        <li>
          Tin nhắn được gửi tới OpenAI, một công ty ở Hoa Kỳ, để tạo câu trả lời. OpenAI có thể giữ tin nhắn tối đa 30
          ngày để phát hiện lạm dụng.
        </li>
        <li>
          Trang này không lưu tin nhắn. Cuộc trò chuyện chỉ nằm trong thẻ trình duyệt của bạn và mất khi bạn tải lại
          trang.
        </li>
        <li>
          Trước khi gửi, trang che các số điện thoại và địa chỉ email thường gặp. Cách che này không bắt được mọi trường
          hợp, nên bạn đừng nhập họ tên, địa chỉ hay thông tin riêng tư khác.
        </li>
        <li>Trang chỉ lưu tổng số câu hỏi và chi phí theo ngày, không gắn với người hỏi.</li>
      </ul>

      <h2>Địa chỉ mạng và cookie</h2>
      <ul>
        <li>
          Để tránh lạm dụng, trang đếm số câu hỏi theo địa chỉ mạng. Địa chỉ được đổi ngay thành một mã không đọc được,
          chỉ giữ trong bộ nhớ tối đa 24 giờ rồi xóa. Trang không lưu địa chỉ gốc.
        </li>
        <li>
          Trang đặt một cookie ngẫu nhiên khi bạn trò chuyện để đếm số câu hỏi, hết hạn sau 24 giờ, và một cookie bảo mật
          để chống giả mạo thao tác. Không cookie nào dùng để theo dõi bạn.
        </li>
      </ul>

      <h2>Lựa chọn của bạn</h2>
      <p>
        Bạn có thể không dùng trợ lý; mọi phần khác của trang vẫn hoạt động. Muốn thôi đồng ý, bạn đóng khung trò chuyện
        và không gửi thêm tin nhắn. Nếu có câu hỏi về dữ liệu của mình, bạn xem{" "}
        <Link href="/gioi-thieu">cách liên hệ</Link>.
      </p>
    </article>
  );
}
