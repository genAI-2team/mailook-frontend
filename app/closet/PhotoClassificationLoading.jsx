import { Loading, Modal } from "@/components/common";

export default function PhotoClassificationLoading({ open }) {
  return (
    <Modal open={open} title="AI 사진 분류 중">
      <div role="status" className="flex items-center gap-3">
        <span aria-hidden="true" className="size-6 shrink-0 rounded-full border-2 border-line border-t-brand motion-safe:animate-spin" />
        <Loading variant="text" message="옷 정보를 채우고 있어요. 잠시만 기다려 주세요." />
      </div>
    </Modal>
  );
}
