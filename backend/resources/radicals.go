package resources

import (
	"encoding/json"
	"fmt"
	"sort"
	"strings"
	"sync"
)

// RadicalGroup 是同一筛选组的部首及其全部汉字；数据从 FATE CharacterJSON 提取。
type RadicalGroup struct {
	Radical    string `json:"radical"`
	Label      string `json:"label"`
	Characters string `json:"characters"`
}

// RadicalCatalog 同时提供网页选项、别名和逐字判定，避免前后端维护不同字表。
type RadicalCatalog struct {
	Source   string            `json:"source"`
	Radicals []RadicalGroup    `json:"radicals"`
	Aliases  map[string]string `json:"aliases"`
}

// radicalAliases 定义本应用合并的常见部首写法；阝保持独立，避免猜测左右耳旁。
var radicalAliases = map[string]string{
	"氵": "水", "氺": "水", "艹": "艸", "钅": "金", "釒": "金",
	"王": "玉", "扌": "手", "忄": "心", "灬": "火", "刂": "刀",
	"犭": "犬", "礻": "示", "衤": "衣", "辶": "辵", "纟": "糸",
	"讠": "言", "饣": "食", "车": "車", "门": "門", "贝": "貝",
	"见": "見", "页": "頁", "风": "風", "飞": "飛", "马": "馬",
	"鱼": "魚", "鸟": "鳥", "麦": "麥", "韦": "韋", "长": "長",
	"卤": "鹵", "黾": "黽", "齐": "齊", "齿": "齒", "龙": "龍",
	"龟": "龜", "戶": "户",
}

var radicalOnce sync.Once
var radicalData RadicalCatalog
var radicalError error
var characterRadicals map[string]string
var knownRadicals map[string]bool

// RadicalSpelling 统一本应用支持的部首别名；不会按五行推断部首。
func RadicalSpelling(value string) string {
	value = strings.TrimSpace(value)
	if canonical, ok := radicalAliases[value]; ok {
		return canonical
	}
	return value
}

// LoadRadicals 从内嵌字库构建只读目录，仅初始化一次并供所有请求共享。
// 1. 按主部首及明确的别名分组，不推断字中任意位置的部件。
// 2. 网页获取的字表与后端校验使用同一份 CharacterJSON。
func LoadRadicals() (*RadicalCatalog, error) {
	radicalOnce.Do(func() {
		var records []struct {
			Char    string `json:"char"`
			Radical string `json:"radical"`
		}
		if err := json.Unmarshal(CharacterJSON, &records); err != nil {
			radicalError = fmt.Errorf("decode radical dictionary: %w", err)
			return
		}
		characterRadicals = make(map[string]string, len(records))
		groups := map[string][]string{}
		for _, record := range records {
			radical := RadicalSpelling(record.Radical)
			if record.Char == "" || radical == "" {
				continue
			}
			characterRadicals[record.Char] = radical
		}
		for char, radical := range characterRadicals {
			groups[radical] = append(groups[radical], char)
		}
		knownRadicals = make(map[string]bool, len(groups))
		keys := make([]string, 0, len(groups))
		for key := range groups {
			keys = append(keys, key)
		}
		sort.Strings(keys)
		labels := map[string]string{"水": "水（氵，三点水）", "金": "金（钅，金字旁）", "艸": "艹（艸，草字头）", "玉": "玉（王，王字旁）", "心": "心（忄，竖心旁）", "手": "手（扌，提手旁）", "火": "火（灬，四点底）", "糸": "糸（纟，绞丝旁）", "言": "言（讠，言字旁）", "辵": "辵（辶，走之旁）", "阝": "阝（按字库独立分类）"}
		radicalData = RadicalCatalog{Source: "babyname/fate resources/character.json", Aliases: radicalAliases}
		for _, key := range keys {
			sort.Strings(groups[key])
			label := labels[key]
			if label == "" {
				label = key + "部"
			}
			radicalData.Radicals = append(radicalData.Radicals, RadicalGroup{Radical: key, Label: label, Characters: strings.Join(groups[key], "")})
			knownRadicals[key] = true
		}
	})
	return &radicalData, radicalError
}

// CanonicalRadical 仅接受字库确实收录的部首，未知输入返回 false。
func CanonicalRadical(value string) (string, bool) {
	if _, err := LoadRadicals(); err != nil {
		return "", false
	}
	canonical := RadicalSpelling(value)
	return canonical, knownRadicals[canonical]
}

// CharacterRadical 返回单字的主部首，供指定字与位置要求的冲突校验使用。
func CharacterRadical(char string) (string, bool) {
	if _, err := LoadRadicals(); err != nil {
		return "", false
	}
	radical, ok := characterRadicals[char]
	return radical, ok
}
