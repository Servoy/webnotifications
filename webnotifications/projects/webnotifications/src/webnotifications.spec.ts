import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ServoyPublicService, WindowRefService } from '@servoy/public';

import { WebNotificationsService } from './webnotifications';

// ---------------------------------------------------------------------------
// WebNotificationsService wraps the browser Notification API. jsdom has none, so a
// fake Notification class is installed on the global (and on the fake native window,
// which isSupported() checks). permission and the requestPermission answer are set per test.
// ---------------------------------------------------------------------------

class FakeNotification {
    static permission: NotificationPermission = 'default';
    static answer: NotificationPermission = 'granted';
    static created: FakeNotification[] = [];
    static requestPermission = vi.fn((cb: (status: string) => void) => cb(FakeNotification.answer));

    onclick: (() => void) | null = null;
    constructor(public title: string, public options: any) {
        FakeNotification.created.push(this);
    }
}

describe('WebNotificationsService', () => {
    let service: WebNotificationsService;
    let nativeWindow: any;

    function createService(supported = true) {
        TestBed.resetTestingModule();
        nativeWindow = supported ? { Notification: FakeNotification } : {};
        TestBed.configureTestingModule({
            providers: [
                WebNotificationsService,
                { provide: ServoyPublicService, useValue: {} },
                { provide: WindowRefService, useValue: { nativeWindow } }
            ]
        });
        return TestBed.inject(WebNotificationsService);
    }

    beforeEach(() => {
        FakeNotification.permission = 'default';
        FakeNotification.answer = 'granted';
        FakeNotification.created = [];
        FakeNotification.requestPermission.mockClear();
        vi.stubGlobal('Notification', FakeNotification);
        service = createService();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    it('reports support based on the window', () => {
        expect(service.isSupported()).toBe(true);
        expect(createService(false).isSupported()).toBe(false);
    });

    it('every api method throws when notifications are not supported', () => {
        const unsupported = createService(false);
        const message = 'Web Notification functionality is not supported by the browser!';
        expect(() => unsupported.requestPermission(vi.fn())).toThrow(message);
        expect(() => unsupported.getPermission()).toThrow(message);
        expect(() => unsupported.isPermitted()).toThrow(message);
        expect(() => unsupported.show('t', 'b', '', '', '', vi.fn())).toThrow(message);
    });

    describe('requestPermission', () => {
        it('answers directly when the user already decided', () => {
            const cb = vi.fn();
            FakeNotification.permission = 'granted';
            service.requestPermission(cb);
            FakeNotification.permission = 'denied';
            service.requestPermission(cb);
            expect(cb.mock.calls).toEqual([[true], [false]]);
            expect(FakeNotification.requestPermission).not.toHaveBeenCalled();
        });

        it('asks the user when there is no decision yet', () => {
            const cb = vi.fn();
            service.requestPermission(cb);
            FakeNotification.answer = 'denied';
            service.requestPermission(cb);
            expect(FakeNotification.requestPermission).toHaveBeenCalledTimes(2);
            expect(cb.mock.calls).toEqual([[true], [false]]);
        });
    });

    it('getPermission and isPermitted read the current permission', () => {
        expect(service.getPermission()).toBe('default');
        expect(service.isPermitted()).toBe(false);
        FakeNotification.permission = 'granted';
        expect(service.getPermission()).toBe('granted');
        expect(service.isPermitted()).toBe(true);
    });

    describe('show', () => {
        it('shows a notification with icon, image and tag and calls back on click', () => {
            const onClick = vi.fn();
            const tag = service.show('Title', 'Body', 'icon.png', 'image.png', 'tag1', onClick);

            expect(tag).toBe('tag1');
            const n = FakeNotification.created[0];
            expect(n.title).toBe('Title');
            expect(n.options).toEqual({ body: 'Body', tag: 'tag1', icon: 'icon.png', image: 'image.png' });
            n.onclick!();
            expect(onClick).toHaveBeenCalledWith('tag1');
        });

        it('generates a tag and leaves out empty icon/image and the click handler', () => {
            vi.useFakeTimers();
            vi.setSystemTime(new Date(1_700_000_000_000));
            const tag = service.show('Title', 'Body', '', '', '', null as any);

            expect(tag).toBe('1700000000000');
            const n = FakeNotification.created[0];
            expect(n.options).toEqual({ body: 'Body', tag: '1700000000000' });
            expect(n.onclick).toBeNull();
        });
    });
});
