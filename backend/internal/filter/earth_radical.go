package filter

import "fmt"

// EarthRadicalRules 限定名字两字的土部首位置；姓氏不计入，五行属性不参与判断。
type EarthRadicalRules struct {
	// AtLeastOne 要求名字中至少一个字的字库部首为土。
	AtLeastOne bool `json:"at_least_one"`
	// First 和 Second 分别对应名字第一、第二字；空值或 any 不限制。
	First  string `json:"first"`
	Second string `json:"second"`
}

// Validate 在生成前拒绝未知位置规则和互相矛盾的限制，避免无意义的全量评分。
func (r EarthRadicalRules) Validate() error {
	for _, rule := range []string{r.First, r.Second} {
		switch rule {
		case "", "any", "required", "excluded":
		default:
			return fmt.Errorf("土字旁位置选项无效：%s", rule)
		}
	}
	if r.AtLeastOne && r.First == "excluded" && r.Second == "excluded" {
		return fmt.Errorf("已要求至少一个土字旁，不能同时将两个字设为不能带土字旁")
	}
	return nil
}

// Matches 是不参与吉凶放宽的硬性规则：
// 1. 位置要求分别检查名字两字，不能交换位置凑结果。
// 2. 至少一个的判断只查看两字部首；五行属土但部首不是土的字不算命中。
func (r EarthRadicalRules) Matches(first, second string) bool {
	matches := func(radical, rule string) bool {
		switch rule {
		case "", "any":
			return true
		case "required":
			return radical == "土"
		case "excluded":
			return radical != "土"
		default:
			return false
		}
	}
	return matches(first, r.First) && matches(second, r.Second) &&
		(!r.AtLeastOne || first == "土" || second == "土")
}
