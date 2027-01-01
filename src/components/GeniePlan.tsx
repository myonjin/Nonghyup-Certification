import { ChevronDown, Star } from "lucide-react";
import { useId, useRef, useState } from "react";
import hiker from "@/assets/trail/hiker.svg";
import hut from "@/assets/trail/hut.svg";
import tentNow from "@/assets/trail/tent-now.svg";
import tent from "@/assets/trail/tent.svg";
import { Loading, SoftBone } from "@/components/Skeletons";
import { Button } from "@/components/ui/button";
import { getCert } from "@/lib/catalog";
import { genieRoute, type Camp, type GenieRoute } from "@/lib/genie-plan";
import { formatPoints } from "@/lib/level";
import { cn } from "@/lib/utils";

/*
 * 지니's plan: 누르면 그 자리에서 펼쳐지는 등산로. 배너의 산이 아래로 이어지고, 맨 밑에서 정상까지 올라간다.
 * 순서는 src/lib/genie-plan.ts에 있다. 여기는 그림과 배치만 맡는다.
 *
 * 길은 카드 옆(세로)과 카드 사이(굽은 길)를 조각으로 그려 잇는다. 카드 높이가 글자 크기나 남은 자격 수에 따라
 * 달라져도 자리를 재지 않고 맞는다. 조각들이 같은 자리에서 만나도록 --lane(카드 옆 폭)과 --road(카드에서 길까지)를 같이 쓴다.
 * 폭은 %가 아니라 정해진 px로 준다. 소수점 자리에서 만나면 이음매가 반 칸씩 어긋나 보인다.
 */
const TRAIL =
  "[--lane:78px] [--road:22px] min-[360px]:[--lane:88px] min-[390px]:[--lane:96px] min-[430px]:[--lane:108px]";
const HILLS = ["bg-trail-1", "bg-trail-2", "bg-trail-3", "bg-trail-4", "bg-trail-5"] as const;
const CRESTS = [
  "fill-trail-1",
  "fill-trail-2",
  "fill-trail-3",
  "fill-trail-4",
  "fill-trail-5",
] as const;
const CARD = "min-w-0 overflow-hidden rounded-xl bg-card shadow-md";

type Side = "left" | "right";
type Props = {
  ownedIds: readonly string[];
  wishlistIds: readonly string[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onWish: (certId: string, on: boolean) => void;
};

export function GeniePlan({ ownedIds, wishlistIds, loading, error, onRetry, onWish }: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <div className="mb-3 pc:contents">
      <h3 className="pc:col-span-full pc:row-start-1 pc:ml-[42%] pc:self-stretch">
        <button
          type="button"
          ref={toggle}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className={cn(
            "press relative grid w-full grid-cols-1 overflow-hidden rounded-2xl bg-trail-sky text-left [--press:0.985] pc:h-full pc:rounded-r-3xl pc:bg-accent pc:[--trail-far:var(--trail-4)] pc:[--trail-mid:var(--trail-2)] pc:[--trail-1:var(--trail-shade)] pc:dark:[--trail-1:var(--brand-green-ink)] pc:dark:[--trail-mid:var(--trail-3)]",
            open && "rounded-b-none",
          )}
        >
          <BannerScene />
          <img
            src={hiker}
            alt=""
            className="absolute bottom-[5%] left-[34%] hidden w-[9%] pc:block"
          />
          {/* 평소에는 그림 비율대로, 글자를 키우면 글자만큼 높아진다 */}
          <span aria-hidden="true" className="col-start-1 row-start-1 aspect-[358/132] pc:hidden" />
          <span className="relative col-start-1 row-start-1 pt-4 pr-16 pb-6 pl-5 pc:pt-8 pc:pl-[18%] pc:pr-0">
            {/* 글자를 크게 키우면 제목이 해와 겹친다. 하늘색 그림자가 그때도 읽히게 한다 */}
            <span className="block font-title text-3xl font-normal text-hero-foreground pc:text-foreground pc:[text-shadow:none] [text-shadow:0_0_2px_var(--trail-sky),0_0_7px_var(--trail-sky)]">
              지니's plan
            </span>
            <span className="block text-sm font-semibold text-hero-sub pc:text-foreground">
              지니가 추천하는 10점 코스
            </span>
          </span>
          <span className="absolute right-3.5 bottom-3.5 grid size-10 place-items-center rounded-full bg-card text-primary">
            <ChevronDown
              className={cn("size-5 motion-safe:transition-transform", open && "rotate-180")}
              strokeWidth={2.6}
              aria-hidden="true"
            />
          </span>
        </button>
      </h3>
      <div
        id={panelId}
        hidden={!open}
        className="pc:col-start-2 pc:row-start-2 pc:mx-auto pc:w-full pc:max-w-lg"
      >
        {!open ? null : loading ? (
          <Loading label="지니's plan" className="rounded-b-2xl bg-trail-1 p-3">
            <SoftBone className="h-36 rounded-xl" />
            <SoftBone className="mt-3 h-52 rounded-xl" />
          </Loading>
        ) : error ? (
          <div className="rounded-b-2xl bg-trail-1 p-3">
            <div className={cn(CARD, "p-4")} role="status">
              <p className="text-sm text-muted-foreground">
                보유 자격을 확인하지 못해 등산로를 그리지 못했어요.
              </p>
              <Button type="button" variant="outline" className="mt-3" onClick={onRetry}>
                다시 시도
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Trail route={genieRoute(ownedIds)} wishlistIds={wishlistIds} onWish={onWish} />
            <Button
              type="button"
              variant="outline"
              className="mt-3 hidden w-full pc:flex"
              aria-controls={panelId}
              onClick={() => {
                setOpen(false);
                toggle.current?.focus({ preventScroll: true });
                toggle.current?.scrollIntoView({ block: "start" });
              }}
            >
              등산로 접기 <ChevronDown aria-hidden="true" className="rotate-180" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function Trail({
  route: { points, camps, done },
  wishlistIds,
  onWish,
}: {
  route: GenieRoute;
  wishlistIds: readonly string[];
  onWish: Props["onWish"];
}) {
  const fromTop = [...camps].reverse();
  // 배율이 정수가 아닌 폰에서는 칸이 맞닿는 곳에 뒤의 색이 한 줄 비친다.
  // 그래서 1px씩 겹치고(-mt-px), 바탕색은 전체가 아니라 칸마다 준다
  return (
    <div className={cn("fade-in isolate -mt-px overflow-hidden rounded-b-2xl", TRAIL)}>
      {camps.length ? (
        <>
          <p className="sr-only">맨 아래 캠프에서 시작해 맨 위 정상까지 올라가는 순서예요.</p>
          <ol reversed aria-label="남은 캠프">
            {fromTop.map((camp, i) => (
              <CampRow
                key={camp.name}
                camp={camp}
                fromTop={i}
                step={camps.length - i}
                summit={i === 0}
                wishlistIds={wishlistIds}
                onWish={onWish}
              />
            ))}
          </ol>
          <Start points={points} hills={camps.length} lane={laneOf(camps.length - 1)} />
        </>
      ) : (
        <div className={cn("flex items-end gap-3 px-4 pt-5 pb-3", HILLS[0])}>
          <img src={hiker} alt="" className="h-15 shrink-0" />
          <p className="mb-2 rounded-2xl bg-hero px-4 py-2 text-sm font-bold text-hero-foreground">
            정상에 도착했어요! 10점을 다 채워서 더 따지 않아도 돼요.
          </p>
        </div>
      )}
      {done.length ? <Climbed points={points} done={done} hill={HILLS[camps.length]!} /> : null}
    </div>
  );
}

/** 위에서 몇 번째냐에 따라 길이 카드의 오른쪽, 왼쪽을 번갈아 지난다 */
const laneOf = (fromTop: number): Side => (fromTop % 2 ? "left" : "right");

function CampRow({
  camp,
  fromTop,
  step,
  summit,
  wishlistIds,
  onWish,
}: {
  camp: Camp;
  fromTop: number;
  /** 아래에서 몇 번째 캠프인지 (1이 지금 오를 캠프) */
  step: number;
  summit: boolean;
  wishlistIds: readonly string[];
  onWish: Props["onWish"];
}) {
  const lane = laneOf(fromTop);
  const now = step === 1;
  return (
    <li className={cn("flow-root", HILLS[fromTop])}>
      {fromTop === 0 ? (
        <div className="relative h-10">
          <Road
            className="top-0 left-[42%] h-[52px] w-[calc(58%-var(--lane)+var(--road))]"
            box="0 0 100 52"
            d="M0 -2C0 38 100 8 100 52"
          />
        </div>
      ) : (
        <div className={cn("relative -mt-px h-[45px]", HILLS[fromTop - 1])}>
          <Crest className={cn("h-7", CRESTS[fromTop])} />
          <Road
            className={cn(
              "-top-[11px] left-[calc(var(--lane)-var(--road))] h-17 w-[calc(100%-2*(var(--lane)-var(--road)))]",
              lane === "right" && "-scale-x-100",
            )}
            box="0 0 100 68"
            d="M100 0C100 46 0 22 0 68"
          />
        </div>
      )}
      <div
        // 카드의 그림자와 금색 테두리가 다음 칸의 바탕에 가리지 않게 한 겹 위에 둔다
        className={cn(
          "relative z-10 grid",
          lane === "right"
            ? "grid-cols-[minmax(0,1fr)_var(--lane)]"
            : "grid-cols-[var(--lane)_minmax(0,1fr)]",
        )}
      >
        <div
          className={cn(
            CARD,
            lane === "right" ? "ml-2.5" : "order-last mr-2.5",
            now && "ring-3 ring-brand-gold",
          )}
        >
          <div
            className={cn(
              "flex min-h-11 flex-wrap items-center justify-between gap-x-2 px-3.5 py-2",
              now
                ? "bg-brand-gold text-on-gold"
                : summit
                  ? "bg-trail-sky text-hero-foreground"
                  : "bg-secondary text-secondary-foreground",
            )}
          >
            <h4 className="font-title text-xl font-normal">{camp.name}</h4>
            <p className="text-sm font-bold">여기까지 {formatPoints(camp.pointsAfter)}점</p>
          </div>
          <div className="px-3.5 pt-2 pb-3">
            <p className="text-sm text-muted-foreground">{camp.reason}</p>
            <ul>
              {camp.certs.map((cert) => {
                const wished = wishlistIds.includes(cert.id);
                return (
                  <li key={cert.id}>
                    <button
                      type="button"
                      aria-pressed={wished}
                      onClick={() => onWish(cert.id, !wished)}
                      className="press-row -mx-2 flex min-h-11 w-[calc(100%+16px)] items-center gap-2 rounded-lg px-2 py-1 text-left text-sm font-semibold"
                    >
                      <Star
                        className={cn(
                          "size-5 shrink-0 text-muted-foreground",
                          wished && "fill-brand-gold text-brand-gold-ink",
                        )}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 wrap-anywhere">
                        {cert.label}
                        {cert.note ? (
                          <span className="block text-xs font-medium text-muted-foreground">
                            {cert.note}
                          </span>
                        ) : null}
                      </span>{" "}
                      <span className="shrink-0 font-medium text-muted-foreground">
                        {formatPoints(getCert(cert.id)?.points ?? 0)}점
                      </span>{" "}
                      <span className="sr-only">퀘스트에 담기</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {now ? (
              <p className="mt-1 text-xs text-muted-foreground">별을 누르면 내 퀘스트에 담겨요</p>
            ) : null}
          </div>
        </div>
        <Lane side={lane} step={step} summit={summit && !now} roomy={camp.certs.length > 1} />
      </div>
    </li>
  );
}

/** 카드 옆으로 난 길과 그 옆의 풍경 */
function Lane({
  side,
  step,
  summit,
  roomy,
}: {
  side: Side;
  step: number;
  summit: boolean;
  roomy: boolean;
}) {
  const camp = step === 1 ? tentNow : step === 2 ? tent : hut;
  return (
    <div aria-hidden="true" className={cn("relative", side === "left" && "-scale-x-100")}>
      {/* 흰 길은 이음매에서 1px 겹치고, 비치는 그림자는 겹치면 진해지므로 딱 맞닿게 둔다 */}
      <span className="absolute inset-y-3 left-[15px] w-3.5 bg-trail-shade/15" />
      <svg className="absolute inset-y-[11px] left-0 h-[calc(100%-22px)] w-11">
        {ROAD.slice(1).map((stroke) => (
          <line key={stroke.className} x1="22" x2="22" y1="0" y2="100%" {...stroke} />
        ))}
      </svg>
      <div className="absolute inset-y-0 right-1 left-8">
        {roomy || summit ? (
          <>
            <Pine className="top-1 left-1 w-[28%]" />
            <Pine className="top-2 right-0 w-[42%]" />
            <Pine className="right-1 bottom-0 w-[38%]" />
          </>
        ) : null}
        {summit ? (
          <svg
            viewBox="-32 -31 60 32"
            className="absolute top-1/2 left-[8%] w-[68%] -translate-y-1/2 fill-trail-road"
          >
            <path d="M-24 0A9 9 0 0 1 -21 -17A13 13 0 0 1 4 -20A11 11 0 0 1 20 -11A6 6 0 0 1 20 0Z" />
          </svg>
        ) : (
          // 왼쪽 길에서는 옆 칸을 통째로 뒤집어 그리므로, 천막과 숫자는 다시 바로 세운다
          <div
            className={cn(
              "absolute inset-x-0 top-1/2 mx-auto max-w-18 -translate-y-1/2",
              side === "left" && "-scale-x-100",
            )}
          >
            <img src={camp} alt="" className="w-full" />
            <svg viewBox="0 0 18 19" className="absolute top-[2.5%] left-[51%] w-[24%]">
              <path
                d="M0 0H18L14 9.5L18 19H0Z"
                className={step === 1 ? "fill-trail-sky" : "fill-brand-gold"}
              />
              {/* 그림 안의 숫자라 깃발과 같이 커지고 작아진다. 캠프 이름은 카드에 글자로 있다 */}
              <text
                x="8"
                y="13.8"
                textAnchor="middle"
                fontSize="12"
                className={cn(
                  "font-extrabold",
                  step === 1 ? "fill-hero-foreground" : "fill-on-gold",
                )}
              >
                {step}
              </text>
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}

/** 출발점: 길 끝에 등산객이 서서 지금 점수를 알려 준다 */
function Start({ points, hills, lane }: { points: number; hills: number; lane: Side }) {
  return (
    <div
      className={cn(
        "relative -mt-px flex h-[93px] items-end gap-2",
        lane === "left"
          ? "pl-[calc(var(--lane)+44px)]"
          : "flex-row-reverse pr-[calc(var(--lane)+44px)]",
        HILLS[hills - 1],
      )}
    >
      <Crest className={cn("h-15", CRESTS[hills])} />
      <Road
        className={cn(
          "-top-[11px] h-[84px] w-[55px]",
          lane === "left"
            ? "left-[calc(var(--lane)-var(--road))]"
            : "right-[calc(var(--lane)-var(--road))] -scale-x-100",
        )}
        box="0 0 55 84"
        d="M0 0C0 48 25 76 55 82"
        ends
      />
      <img
        src={hiker}
        alt=""
        className={cn("relative mb-1.5 h-15", lane === "left" && "-scale-x-100")}
      />
      <p className="relative mb-6 rounded-full bg-hero px-3.5 py-1.5 text-sm font-bold whitespace-nowrap text-hero-foreground">
        {points > 0 ? `지금 ${formatPoints(points)}점` : "여기서 출발"}
      </p>
    </div>
  );
}

const STAMP_TILT = ["-rotate-2", "rotate-2", "-rotate-1", "rotate-1"] as const;

/** 딴 자격을 등산 도장처럼 모은다 */
function Climbed({ points, done, hill }: Pick<GenieRoute, "points" | "done"> & { hill: string }) {
  return (
    <div className={cn("-mt-px px-2.5 pt-1 pb-4", hill)}>
      <div className={cn(CARD, "p-4 text-accent-foreground")}>
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <h4 className="font-title text-xl font-normal">등산완료</h4>
          <p className="text-sm font-bold">
            {done.length}개, {formatPoints(points)}점
          </p>
        </div>
        <ul aria-label="딴 자격" className="mt-2.5 flex flex-wrap gap-3">
          {done.map((cert, i) => (
            <li
              key={cert.id}
              className={cn(
                "max-w-full rounded-lg border-2 border-brand-green-ink px-3.5 py-2 text-center shadow-[inset_0_0_0_2px_var(--card),inset_0_0_0_3px_var(--brand-green-ink)]",
                STAMP_TILT[i % STAMP_TILT.length],
              )}
            >
              <span className="block text-sm leading-tight font-extrabold wrap-anywhere">
                {cert.label}
              </span>
              <span className="block text-xs font-bold">{formatPoints(cert.points)}점</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ───────── 그림 조각 ───────── */

/** 길 한 겹씩: 그림자, 길, 가운데 점선. 조각마다 같은 굵기로 겹쳐 그린다 */
const ROAD = [
  { className: "stroke-trail-shade/15", strokeWidth: 14 },
  { className: "stroke-trail-road", strokeWidth: 10 },
  {
    className: "stroke-trail-road-dot",
    strokeWidth: 2.2,
    strokeDasharray: "1 9",
    strokeLinecap: "round",
  },
] as const;

/** 굽은 길. 폭에 맞춰 늘어나도 길 굵기는 그대로다. ends는 아래 끝에서 길이 끝난다는 뜻(둥글게 막는다) */
function Road({
  className,
  box,
  d,
  ends = false,
}: {
  className: string;
  box: string;
  d: string;
  ends?: boolean;
}) {
  return (
    <svg
      viewBox={box}
      preserveAspectRatio="none"
      aria-hidden="true"
      strokeLinecap={ends ? "round" : "butt"}
      className={cn(
        "pointer-events-none absolute overflow-visible fill-none",
        // 위쪽 끝은 다른 조각과 맞닿으므로 둥근 부분을 잘라 낸다
        ends && "[clip-path:inset(0_-20px_-20px)]",
        className,
      )}
    >
      {ROAD.map((stroke) => (
        <path key={stroke.className} d={d} vectorEffect="non-scaling-stroke" {...stroke} />
      ))}
    </svg>
  );
}

/** 앞 언덕의 물결 모양 윗선. 칸의 아래쪽을 채운다 */
function Crest({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 100 20"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={cn("absolute inset-x-0 -bottom-px w-full", className)}
    >
      <path d="M0 7C10 2 22 1 36 4S62 11 78 6S94 2 100 4V20H0Z" />
    </svg>
  );
}

function Pine({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="-20 -47 40 54" className={cn("absolute", className)}>
      <path d="M-2.5 -4h5v10h-5Z" className="fill-trail-shade/45" />
      <path
        d="M0 -44L11 -27H6.5L14.5 -14H9L18 0H-18L-9 -14H-14.5L-6.5 -27H-11Z"
        className="fill-trail-shade/30"
      />
      <path d="M0 -44L11 -27H6.5L14.5 -14H9L18 0H0Z" className="fill-trail-shade/20" />
    </svg>
  );
}

function BannerScene() {
  return (
    <svg
      viewBox="0 0 358 132"
      preserveAspectRatio="xMaxYMax slice"
      aria-hidden="true"
      className="absolute inset-0 size-full pc:inset-auto pc:bottom-0 pc:right-0 pc:h-auto pc:[mask-image:linear-gradient(to_right,transparent,currentColor_24%)]"
    >
      <circle cx="262" cy="46" r="24" className="fill-brand-gold" />
      <path
        d="M0 132V92L44 66L70 80L112 48L150 78L196 52L228 70L262 30L300 66L326 54L358 78V132Z"
        className="fill-trail-far"
      />
      <path d="M262 30L276 45L268 50L262 44L255 51L249 45Z" className="fill-trail-road" />
      <path
        d="M0 132V112L52 94L96 108L150 86L206 106L254 88L306 104L358 92V132Z"
        className="fill-trail-mid"
      />
      <path d="M0 133V124C60 114 120 128 190 118S300 112 358 120V133Z" className="fill-trail-1" />
      <g className="fill-none stroke-trail-road" strokeWidth="2.6" strokeLinecap="round">
        <path
          d="M150 126C190 118 176 104 206 106S246 104 240 88S262 70 256 58S264 46 262 34"
          strokeDasharray="1 6"
        />
        <path d="M262 31V10" />
      </g>
      <path d="M263 10L281 15.5L263 21Z" className="fill-trail-road" />
    </svg>
  );
}
