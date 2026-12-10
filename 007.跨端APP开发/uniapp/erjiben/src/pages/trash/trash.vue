<template>
	<view class="app-shell">
		<view class="frame">
			<view class="topbar">
				<view class="topbar-l">
					<text class="icon-btn" @click="back">‹</text>
					<text class="topbar-title">回收站</text>
					<text class="topbar-sub">{{ items.length }} 篇 · 30 天后清除</text>
				</view>
				<view class="topbar-r">
					<text class="icon-btn" @click="purge">清理过期</text>
				</view>
			</view>

			<scroll-view class="view" scroll-y>
				<view v-if="!items.length" class="empty">
					<text class="empty-mark">🗑</text>
					<text class="empty-title">回收站是空的</text>
					<text class="empty-note">删除的日记会先放到这里，30 天后彻底清除</text>
				</view>

				<view v-else class="chart-card">
					<view class="rows">
						<view v-for="e in items" :key="e.id" class="row">
							<view class="row-main" @click="open(e)">
								<view class="row-title">{{ e.title || e.date }}</view>
								<view class="row-sub">{{ e.date }} · 删除于 {{ fmt(e.deletedAt) }}</view>
							</view>
							<view class="row-ops">
								<text class="link-btn" @click="restore(e)">恢复</text>
								<text class="link-btn is-danger" @click="remove(e)">彻底删除</text>
							</view>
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
import { deletedEntries, hardDelete, restore as restoreEntry } from '../../utils/store.js';
import { confirm, toast } from '../../utils/toast.js';

/** 回收站 —— 对应 002 的 js/views/trash.js */
export default {
	data() {
		return { items: [] };
	},
	async onShow() {
		this.items = await deletedEntries().catch(() => []);
	},
	methods: {
		back() { uni.navigateBack({ delta: 1, fail: () => uni.reLaunch({ url: '/pages/today/today' }) }); },
		fmt(v) {
			if (!v) return '—';
			const d = new Date(v);
			return isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('zh-CN');
		},
		open(e) { uni.navigateTo({ url: '/pages/entry/entry?id=' + e.id }); },
		async restore(e) {
			try {
				await restoreEntry(e.id);
				toast('已恢复');
				this.items = await deletedEntries().catch(() => []);
			} catch (err) { toast(err.message || '恢复失败', 'warn'); }
		},
		async remove(e) {
			const ok = await confirm({
				title: '彻底删除？',
				message: '删除后无法恢复。',
				confirmLabel: '彻底删除',
				danger: true,
			});
			if (!ok) return;
			try {
				await hardDelete(e.id);
				toast('已彻底删除');
				this.items = await deletedEntries().catch(() => []);
			} catch (err) { toast(err.message || '删除失败', 'warn'); }
		},
		async purge() {
			const ok = await confirm({
				title: '清理过期的日记？',
				message: '删除超过 30 天的记录。',
				confirmLabel: '清理',
				danger: true,
			});
			if (!ok) return;
			try {
				const { purgeExpired } = await import('../../utils/store.js');
				const n = await purgeExpired(30);
				toast(`已清理 ${n} 篇`);
				this.items = await deletedEntries().catch(() => []);
			} catch (err) { toast(err.message || '清理失败', 'warn'); }
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.row-ops { display: flex; gap: $sp-2; flex: none; }
.link-btn { font-size: $fs-sm; color: $purple-deep; }
.link-btn.is-danger { color: $critical; }
</style>
