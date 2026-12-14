package filter

import (
	"fmt"
	"strings"
	"unicode"

	"github.com/babyname/fate/v4/resources"
)

// RadicalRules 限定名字两字的主部首位置；空 Radical 按旧接口兼容为土，规则全空时不限。
type RadicalRules struct {
	// Radical 是选中的部首，支持目录中的常见写法别名。
	Radical string `json:"radical,omitempty"`
	// AtLeastOne 要求名字中至少一个字属于选中的部首组。
	AtLeastOne bool `json:"at_least_one"`
	// First 和 Second 分别对应名字第一、第二字；空值或 any 不限制。
	First  string `json:"first"`
	Second string `json:"second"`
}

// EarthRadicalRules 保留旧 Go 调用方及 earth_radical 请求的类型兼容。
type EarthRadicalRules = RadicalRules

func (r RadicalRules) target() string {
	if r.Radical == "" {
		return "土"
	}
	return resources.RadicalSpelling(r.Radical)
}

func (r RadicalRules) label() string {
	if r.target() == "土" {
		return "土字旁"
	}
	return r.target() + "部首"
}

// Validate 在生成前拒绝未知位置规则和互相矛盾的限制，避免无意义的全量评分。
func (r RadicalRules) Validate() error {
	if _, ok := resources.CanonicalRadical(r.target()); !ok {
		return fmt.Errorf("请选择字库支持的部首")
	}
	for _, rule := range []string{r.First, r.Second} {
		switch rule {
		case "", "any", "required", "excluded":
		default:
			return fmt.Errorf("%s位置选项无效：%s", r.label(), rule)
		}
	}
	if r.AtLeastOne && r.First == "excluded" && r.Second == "excluded" {
		return fmt.Errorf("已要求至少一个%s，不能同时将两个字设为不能带", r.label())
	}
	return nil
}

// Matches 是不参与吉凶放宽的硬性规则：
// 1. 位置要求分别检查名字两字，不能交换位置凑结果。
// 2. 至少一个只查看字库主部首，按同一别名规则归组，五行属性不参与。
func (r RadicalRules) Matches(first, second string) bool {
	target := r.target()
	first, second = resources.RadicalSpelling(first), resources.RadicalSpelling(second)
	matches := func(radical, rule string) bool {
		switch rule {
		case "", "any":
			return true
		case "required":
			return radical == target
		case "excluded":
			return radical != target
		default:
			return false
		}
	}
	return matches(first, r.First) && matches(second, r.Second) &&
		(!r.AtLeastOne || first == target || second == target)
}

// ParseNameCharacters 将请求中的分隔字符清理为不重复的汉字列表。
// 1. 包含字最多两字，每个字都必须在名字中出现，姓氏不计。
// 2. 重复字按一个条件处理；数字、字母等非法内容立即拒绝。
func ParseNameCharacters(value string, maximum int) ([]string, error) {
	var result []string
	seen := map[rune]bool{}
	for _, char := range value {
		if unicode.IsSpace(char) || strings.ContainsRune(",，、", char) {
			continue
		}
		if !unicode.Is(unicode.Han, char) {
			return nil, fmt.Errorf("指定用字只能填写汉字")
		}
		if !seen[char] {
			result = append(result, string(char))
			seen[char] = true
		}
	}
	if maximum > 0 && len(result) > maximum {
		return nil, fmt.Errorf("名字只有两个字，必须包含的字最多填写%d个", maximum)
	}
	return result, nil
}

// ValidateCharacters 提前拒绝必含字、避用字和部首位置之间无法同时满足的要求。
// 1. 每个必含字必须能放入名字的至少一个位置；两个必含字还需检查两种排列。
// 2. 不依赖姓氏，不把必含字扩展为每个候选字都必须相同。
func (r RadicalRules) ValidateCharacters(required, avoided []string) error {
	if err := r.Validate(); err != nil {
		return err
	}
	if len(required) > 2 {
		return fmt.Errorf("必须包含的字最多填写两个")
	}
	radicals := make([]string, 0, len(required))
	for _, char := range required {
		for _, avoid := range avoided {
			if char == avoid {
				return fmt.Errorf("“%s”同时出现在必含字和避用字中", char)
			}
		}
		radical, ok := resources.CharacterRadical(char)
		if !ok {
			return fmt.Errorf("字库未收录“%s”，请更换必含字", char)
		}
		radicals = append(radicals, radical)
	}
	if len(radicals) == 0 {
		return nil
	}
	if len(radicals) == 2 {
		if r.Matches(radicals[0], radicals[1]) || r.Matches(radicals[1], radicals[0]) {
			return nil
		}
	} else {
		// 剩余位置分别尝试目标部首与其他部首，判断硬性条件是否仍有可行解。
		for _, other := range []string{r.target(), "__other__"} {
			if r.Matches(radicals[0], other) || r.Matches(other, radicals[0]) {
				return nil
			}
		}
	}
	return fmt.Errorf("必须包含的字与部首位置要求冲突，请调整条件")
}
