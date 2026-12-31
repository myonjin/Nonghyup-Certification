import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { SearchField } from "@/components/SearchField";

const box = () => screen.getByRole("searchbox", { name: "자격 검색" });
const type = (value: string) => fireEvent.change(box(), { target: { value } });

describe("이름으로 찾는 칸", () => {
  it("값이 늦게 돌아와도 친 글자를 그대로 두고, 돌아온 뒤에는 밖에서 바꾼 값을 따른다", () => {
    const sent: string[] = [];
    let arrive: (value: string) => void = () => {};
    function Screen() {
      const [value, setValue] = useState("");
      arrive = setValue;
      return (
        <SearchField
          label="자격 검색"
          placeholder=""
          value={value}
          onChange={(q) => sent.push(q)}
        />
      );
    }
    render(<Screen />);
    type("컴");
    type("컴활");
    expect(box()).toHaveValue("컴활");
    act(() => arrive("컴"));
    expect(box()).toHaveValue("컴활");
    act(() => arrive("컴활"));
    expect(sent).toEqual(["컴", "컴활"]);
    // 아이폰은 버튼을 눌러도 칸에서 커서가 빠지지 않는다. 그래도 "필터 초기화"를 누르면 비어야 한다
    box().focus();
    act(() => arrive(""));
    expect(box()).toHaveValue("");
  });

  it("한 글자를 만드는 중에는 찾지 않고, 다 만들면 찾는다", () => {
    const onChange = vi.fn();
    render(<SearchField label="자격 검색" placeholder="" value="" onChange={onChange} />);
    fireEvent.compositionStart(box());
    type("ㅋ");
    type("커");
    expect(box()).toHaveValue("커");
    expect(onChange).not.toHaveBeenCalled();
    type("컴");
    fireEvent.compositionEnd(box());
    expect(onChange.mock.calls).toEqual([["컴"]]);
  });
});
