<template>
	<view class="app-shell">
		<view class="frame">
			<view class="topbar">
				<view class="topbar-l">
					<text class="cal-month">{{ monthLabel }}</text>
					<text class="topbar-sub">本月已记 {{ monthCount }} 天 · 最长连续 {{ longest }} 天</text>
				</view>
				<view class="topbar-r">
					<text class="icon-btn" @click="shift(-1)">‹</text>
					<text class="icon-btn" @click="shift(1)">›</text>
					<text class="icon-btn" @click="goToday">今</text>
				</view>
			</view>

			<scroll-view class="view" scroll-y>
				<view class="chart-card">
					<view class="cal-week">
						<text v-for="w in WEEK_HEAD" :key="w" class="cal-week-cell">{{ w }}</text>
					</view>
					<view class="cal-grid">
						<view v-for="(c, i) in cells" :key="i" class="cal-cell"
							:class="c.cls" @click="pick(c)">
							<text class="cal-num">{{ c.day }}</text>
						</view>
					</view>
					<view class="cal-legend">
						<view v-for="l in LEGEND" :key="l.label" class="cal-legend-item">
							<view class="cal-swatch" :style="{ background: l.bg }"></view>
							<text>{{ l.label }}</text>
						</view>
					</view>
				</view>

				<view class="chart-card">
					<view class="chart-head">
						<view>
							<text class="chart-title">本月统计</text>
							<text class="chart-sub">按 002 的口径：只算已完成的日记</text>
						</view>
					</view>
					<view class="stat-row">
						<view class="tile">
							<text class="tile-label">本月记录</text>
							<view class="tile-value"><text>{{ monthCount }}</text><text class="tile-unit">天</text></view>
						</view>
						<view class="tile">
							<text class="tile-label">平均心情</text>
							<view class="tile-value"><text>{{ avgMood }}</text><text class="tile-unit">/ 5</text></view>
						</view>
						<view class="tile">
							<text class="tile-label">最长连续</text>
							<view class="tile-value"><text>{{ longest }}</text><text class="tile-unit">天</text></view>
						</view>
					</view>
				</view>
				<view style="height: 60rpx"></view>
			</scroll-view>
		</view>

		<view class="tabbar">
			<view v-for="t in TABS" :key="t.id" class="tabbar-item" :class="{ 'is-on': t.id === 'calendar' }"
				@click="go(t)">
				<text class="ico">{{ t.icon }}</text><text>{{ t.label }}</text>
			</view>
		</view>
		<toast-host />
	</view>
</template>

<script>
import { moodStats } from '../../utils/analytics.js';
import { allEntries } from '../../utils/store.js';
import { WEEK_HEAD, diffDays, fmtMonth, todayStr } from '../../utils/util.js';

/** 日历页 —— 对应 002 的 js/views/calendar.js */
export default {
	data() {
		return {
			cursor: todayStr().slice(0, 7),
			entries: [],
			WEEK_HEAD,
			LEGEND: [
				{ label: '心情 ≥4', bg: '#F8EAD3' },
				{ label: '心情 3', bg: '#EFE4D4' },
				{ label: '心情 1-2', bg: '#E4E8EF' },
				{ label: '无记录', bg: '#F1E8DC' },
			],
			TABS: [
				{ id: 'today', label: '今日', icon: '📅', url: '/pages/today/today' },
				{ id: 'calendar', label: '日历', icon: '📆', url: '/pages/calendar/calendar' },
				{ id: 'insights', label: '回顾', icon: '📊', url: '/pages/insights/insights' },
				{ id: 'settings', label: '我的', icon: '⚙️', url: '/pages/settings/settings' },
			],
		};
	},
	computed: {
		monthLabel() {
			const [y, m] = this.cursor.split('-');
			return `${y} 年 ${Number(m)} 月`;
		},
		monthEntries() {
			return this.entries.filter(e => e.date.startsWith(this.cursor));
		},
		monthCount() {
			return this.monthEntries.filter(e => e.completed && !e.deletedAt).length;
		},
		longest() {
			const dates = [...new Set(this.monthEntries.filter(e => e.completed && !e.deletedAt).map(e => e.date))].sort();
			let best = 0, cur = 0, prev = null;
			for (const d of dates) {
				cur = (prev && diffDays(prev, d) === 1) ? cur + 1 : 1;
				best = Math.max(best, cur);
				prev = d;
			}
			return best;
		},
		avgMood() {
			const s = moodStats(this.monthEntries);
			return s.avg != null ? s.avg.toFixed(1) : '—';
		},
		cells() {
			const byDate = new Map(this.entries.map(e => [e.date, e]));
			const [y, m] = this.cursor.split('-').map(Number);
			const first = new Date(y, m - 1, 1);
			const lead = (first.getDay() + 6) % 7;   // 周一为一周之始
			const start = new Date(y, m - 1, 1 - lead);
			const today = todayStr();
			const out = [];
			for (let i = 0; i < 42; i++) {
				const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
				const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
				const inMonth = d.getMonth() === m - 1;
				const e = byDate.get(ds);
				const future = ds > today;
				let cls = 'cal-cell';
				if (!inMonth) cls += ' is-other';
				else if (e) {
					const sc = e.mood && e.mood.score;
					if (sc >= 4) cls += ' mood-good';
					else if (sc === 3) cls += ' mood-mid';
					else if (sc) cls += ' mood-low';
					else cls += ' is-none';
				} else cls += ' is-none';
				if (future) cls += ' is-future';
				if (ds === today) cls += ' is-today';
				out.push({ day: d.getDate(), date: ds, cls, future });
			}
			return out;
		},
	},
	async onShow() {
			this.entries = await allEntries().catch(() => []);
		},
	methods: {
		shift(delta) {
			const [y, m] = this.cursor.split('-').map(Number);
			const d = new Date(y, m - 1 + delta, 1);
			this.cursor = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
		},
		goToday() {
			this.cursor = todayStr().slice(0, 7);
		},
		pick(c) {
			if (c.future) return;      // 未来不可写
			uni.reLaunch({ url: '/pages/today/today?date=' + c.date });
		},
		go(t) {
			uni.reLaunch({ url: t.url });
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.cal-month { font-size: $fs-xl; font-weight: 650; color: $ink; }
.cal-week { display: flex; margin-bottom: $sp-1; }
.cal-week-cell {
	flex: 1;
	text-align: center;
	font-size: $fs-xs;
	color: $ink-3;
	padding: $sp-1 0;
}
.cal-grid { display: flex; flex-wrap: wrap; }
.cal-cell {
	width: 14.285%;
	height: 88rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	border-radius: $radius-sm;
	margin: 2rpx;
	background: $field-5;
}
.cal-cell.is-other { opacity: .35; }
.cal-cell.is-none { background: $field-5; }
.cal-cell.mood-good { background: $field-6; }
.cal-cell.mood-mid { background: $field-7; }
.cal-cell.mood-low { background: $field-8; }
.cal-cell.is-future { opacity: .3; }
.cal-cell.is-today { outline: 2rpx solid $brand; }
.cal-num { font-size: $fs-sm; color: $ink-2; }
.cal-legend {
	display: flex;
	flex-wrap: wrap;
	gap: $sp-2 $sp-4;
	margin-top: $sp-3;
}
.cal-legend-item {
	display: flex;
	align-items: center;
	gap: 8rpx;
	font-size: $fs-xs;
	color: $ink-3;
}
.cal-swatch { width: 24rpx; height: 24rpx; border-radius: 6rpx; }
</style>
