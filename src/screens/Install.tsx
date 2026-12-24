import { askToInstall, inAppBrowser, useInstallWay } from "../app/install.ts";
import { close, openSheet } from "../app/router.ts";
import { AddToHomeIcon, ShareIcon } from "../ui/icons.tsx";
import { Sheet } from "../ui/Sheet.tsx";

/** Offers to put the app on the home screen, on phones where that is possible and not done yet. */
export function InstallTip() {
  const way = useInstallWay();
  if (!way) return null;
  return (
    <button className="secondary" onClick={() => (way === "ask" ? void askToInstall() : openSheet("install"))}>
      <AddToHomeIcon /> 홈 화면에 추가
    </button>
  );
}

export function InstallSheet() {
  return (
    <Sheet title="홈 화면에 추가" onClose={close}>
      {inAppBrowser ? (
        <ol className="steps">
          <li>메뉴에서 ‘다른 브라우저로 열기’</li>
          <li>‘홈 화면에 추가’ 다시 누르기</li>
        </ol>
      ) : (
        <ol className="steps">
          <li>
            <ShareIcon /> 공유 <small>(주소 옆 메뉴 안)</small>
          </li>
          <li>
            <AddToHomeIcon /> 홈 화면에 추가 <small>(‘더 보기’ 안)</small>
          </li>
          <li>추가</li>
        </ol>
      )}
      {!inAppBrowser && <p className="fact">사파리에만 두면, 7일 동안 안 열 때 적은 내용이 지워질 수 있어요.</p>}
      <button className="primary" onClick={close}>
        닫기
      </button>
    </Sheet>
  );
}
