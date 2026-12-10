<template>
	<view class="app-shell">
		<view class="frame">
			<view class="topbar">
				<view class="topbar-l">
					<text class="topbar-title">我的</text>
				</view>
			</view>

			<scroll-view class="view" scroll-y>
				<!-- 提醒 -->
				<view class="chart-card">
					<view class="chart-head">
						<view>
							<text class="chart-title">每日提醒</text>
							<text class="chart-sub">到点提醒你写今天的日记</text>
						</view>
						<switch :checked="s.reminderEnabled" color="#B65C3C" @change="onReminder" />
					</view>
					<view class="field">
						<text class="field-label">提醒时间</text>
						<picker mode="time" :value="s.reminderTime" @change="onTime">
							<view class="picker-field">{{ s.reminderTime }}</view>
						</picker>
					</view>
					<view class="field">
						<text class="field-label">提醒文案</text>
						<input class="input" :value="s.reminderText" @blur="onText" />
					</view>
				</view>

				<!-- 外观 -->
				<view class="chart-card">
					<view class="chart-head">
						<view>
							<text class="chart-title">外观</text>
							<text class="chart-sub">主题与字号</text>
						</view>
					</view>
					<view class="field">
						<text class="field-label">主题</text>
						<view class="segmented">
							<text v-for="t in THEMES" :key="t.id" class="chip-btn" :class="{ 'is-on': s.theme === t.id }"
								@click="setTheme(t.id)">{{ t.label }}</text>
						</view>
					</view>
					<view class="field">
						<text class="field-label">字号</text>
						<view class="segmented">
							<text v-for="t in SCALES" :key="t.id" class="chip-btn" :class="{ 'is-on': s.fontScale === t.id }"
								@click="setScale(t.id)">{{ t.label }}</text>
						</view>
					</view>
				</view>

				<!-- 数据 -->
				<view class="chart-card">
					<view class="chart-head">
						<view>
							<text class="chart-title">数据</text>
							<text class="chart-sub">导出、回收站、清理</text>
						</view>
					</view>
					<view class="rows">
						<view class="row" @click="goAccount">
							<view class="row-main"><view class="row-title">账号</view>
								<view class="row-sub">{{ userName }}</view></view>
							<view class="row-value">›</view>
						</view>
						<view class="row" @click="exportData">
							<view class="row-main"><view class="row-title">导出日记</view>
								<view class="row-sub">Markdown / 纯文本 / JSON</view></view>
							<view class="row-value">›</view>
						</view>
						<view class="row" @click="goTrash">
							<view class="row-main"><view class="row-title">回收站</view>
								<view class="row-sub">删除的日记暂存这里</view></view>
							<view class="row-value">›</view>
						</view>
						<view class="row" @click="goTags">
							<view class="row-main"><view class="row-title">标签管理</view>
								<view class="row-sub">重命名、合并、删除</view></view>
							<view class="row-value">›</view>
						</view>
					</view>
				</view>

				<view class="chart-card">
					<view class="rows">
						<view class="row" @click="goSearch">
							<view class="row-main"><view class="row-title">搜索</view></view>
							<view class="row-value">›</view>
						</view>
						<view class="row" @click="goAchievements">
							<view class="row-main"><view class="row-title">成就与连续记录</view></view>
							<view class="row-value">›</view>
						</view>
					</view>
				</view>

				<view class="version">日记本 v1.2.0 · 跨端版</view>
				<view style="height: 60rpx"></view>
			</scroll-view>
		</view>

		<view class="tabbar">
			<view v-for="t in TABS" :key="t.id" class="tabbar-item" :class="{ 'is-on': t.id === 'settings' }"
				@click="goTab(t)">
				<text class="ico">{{ t.icon }}</text><text>{{ t.label }}</text>
			</view>
		</view>
		<toast-host />
	</view>
</template>

<script>
import { getCachedUser } from '../../utils/api.js';
import { allEntries, getSettings, setSettings, toMarkdown, toPlainText } from '../../utils/store.js';
import { confirm, toast } from '../../utils/toast.js';

/** 设置页 —— 对应 002 的 js/views/settings.js */
export default {
	data() {
		return {
			s: getSettings(),
			THEMES: [
				{ id: 'system', label: '跟随系统' },
				{ id: 'light', label: '浅色' },
				{ id: 'dark', label: '深色' },
			],
			SCALES: [
				{ id: 'sm', label: '小' },
				{ id: 'md', label: '标准' },
				{ id: 'lg', label: '大' },
				{ id: 'xl', label: '特大' },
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
		userName() {
			const u = getCachedUser();
			return u ? u.username : '未登录';
		},
	},
	onShow() {
		this.s = getSettings();
	},
	methods: {
		onReminder(e) { this.s = setSettings({ reminderEnabled: e.detail.value }); },
		onTime(e) { this.s = setSettings({ reminderTime: e.detail.value }); },
		onText(e) { this.s = setSettings({ reminderText: e.detail.value }); },
		setTheme(id) { this.s = setSettings({ theme: id }); },
		setScale(id) { this.s = setSettings({ fontScale: id }); },

		goAccount() { uni.navigateTo({ url: '/pages/account/account' }); },
		goTrash() { uni.navigateTo({ url: '/pages/trash/trash' }); },
		goTags() { uni.navigateTo({ url: '/pages/tags/tags' }); },
		goSearch() { uni.navigateTo({ url: '/pages/search/search' }); },
		goAchievements() { uni.navigateTo({ url: '/pages/achievements/achievements' }); },
		goTab(t) { uni.reLaunch({ url: t.url }); },

		async exportData() {
			const list = await allEntries().catch(() => []);
			if (!list.length) { toast('还没有日记可以导出', 'warn'); return; }
			const opts = ['Markdown', '纯文本', 'JSON'];
			const r = await confirm({
				title: '导出日记',
				message: '共 ' + list.length + ' 篇。当前版本导出到剪贴板/分享，App 端可保存到文件。',
				confirmLabel: 'Markdown',
			});
			if (!r) return;
			const text = toMarkdown(list);
			uni.setClipboardData({
				data: text,
				success: () => toast('已复制到剪贴板', 'good'),
				fail: () => toast('复制失败', 'warn'),
			});
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.picker-field {
	min-height: 72rpx;
	padding: 0 $sp-3;
	background: $field;
	border-radius: $radius;
	font-size: $fs-base;
	color: $ink;
	display: flex;
	align-items: center;
}
.version {
	text-align: center;
	font-size: $fs-xs;
	color: $ink-4;
	padding: $sp-4 0;
}
</style>
