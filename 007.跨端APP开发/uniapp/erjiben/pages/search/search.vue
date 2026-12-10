<template>
	<view class="app-shell">
		<view class="frame">
			<view class="topbar">
				<view class="topbar-l">
					<text class="icon-btn" @click="back">‹</text>
					<input class="search-input" v-model="q" placeholder="搜索日记…" confirm-type="search"
						@input="onSearch" @confirm="onSearch" />
				</view>
				<view class="topbar-r">
					<text class="icon-btn" @click="toggleFilter">{{ filterLabel }}</text>
				</view>
			</view>

			<scroll-view class="view" scroll-y>
				<view v-if="!q" class="empty">
					<text class="empty-mark">🔍</text>
					<text class="empty-title">搜点什么</text>
					<text class="empty-note">标题、反思、开心的事、不开心的事、收获、标签、改进项都能搜</text>
				</view>

				<view v-else-if="!results.length" class="empty">
					<text class="empty-mark">🤔</text>
					<text class="empty-title">没有找到</text>
					<text class="empty-note">换个词试试</text>
				</view>

				<view v-else class="rows">
					<view v-for="r in results" :key="r.id" class="row" @click="open(r)">
						<view class="row-main">
							<view class="row-title">{{ r.title || r.date }}</view>
							<view class="row-sub">{{ r.date }} · {{ r.snippet }}</view>
						</view>
					</view>
				</view>
				<view style="height: 60rpx"></view>
			</scroll-view>
		</view>
		<toast-host />
	</view>
</template>

<script>
import { allEntries } from '../../utils/store.js';

/** 搜索页 —— 对应 002 的 js/views/search.js */
export default {
	data() {
		return { q: '', entries: [], scope: 'all' };
	},
	computed: {
		filterLabel() {
			return this.scope === 'all' ? '全部' : '正文';
		},
		results() {
			const kw = this.q.trim().toLowerCase();
			if (!kw) return [];
			const out = [];
			for (const e of this.entries) {
				if (this.scope === 'all' && String(e.title || '').toLowerCase().includes(kw)) {
					out.push({ id: e.id, date: e.date, title: e.title, snippet: '标题匹配' });
					continue;
				}
				const hit = this.findIn(e, kw);
				if (hit) out.push({ id: e.id, date: e.date, title: e.title, snippet: hit });
			}
			return out;
		},
	},
	async onShow() {
		this.entries = await allEntries().catch(() => []);
	},
	methods: {
		onSearch() {},
		toggleFilter() {
			this.scope = this.scope === 'all' ? 'body' : 'all';
		},
		findIn(e, kw) {
			const sections = [
				['反思', e.reflection],
				['开心', (e.happy || []).join(' ')],
				['不开心', (e.unhappy || []).join(' ')],
				['收获', (e.gains || []).join(' ')],
				['改进', (e.improvements || []).map(i => i.content).join(' ')],
				['标签', (e.tags || []).join(' ')],
			];
			for (const [label, text] of sections) {
				if (text && String(text).toLowerCase().includes(kw)) {
					const at = String(text).toLowerCase().indexOf(kw);
					const s = String(text);
					const start = Math.max(0, at - 12);
					return label + '：…' + s.slice(start, start + 40) + '…';
				}
			}
			return null;
		},
		open(r) {
			uni.navigateTo({ url: '/pages/entry/entry?id=' + r.id });
		},
		back() { uni.navigateBack({ delta: 1, fail: () => uni.reLaunch({ url: '/pages/today/today' }) }); },
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.search-input {
	flex: 1;
	min-width: 0;
	height: 64rpx;
	padding: 0 $sp-3;
	background: $field;
	border-radius: $radius;
	font-size: $fs-base;
	color: $ink;
}
</style>
