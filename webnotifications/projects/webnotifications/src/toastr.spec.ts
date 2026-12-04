import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Subject } from 'rxjs';
import { ServoyPublicService } from '@servoy/public';
import { ToastrService } from '@servoy/ngx-toastr';

import { ServoyToastrService } from './toastr';
import { ServoyToast } from './servoytoastr';

// ---------------------------------------------------------------------------
// ServoyToastrService maps the Servoy toastr api (info/warning/error/success with
// toastrOptions, a toastr id and an onClick callback) onto ngx-toastr. ToastrService is
// replaced by a fake that hands out ActiveToasts with Subjects, so a test can fire
// onTap / onAction / onHidden like ngx-toastr does.
// ---------------------------------------------------------------------------

interface FakeToast {
    toastId: number;
    onHidden: Subject<void>;
    onTap: Subject<void>;
    onAction: Subject<unknown>;
}

function createFakeToastr() {
    let nextId = 1;
    const shown: Array<{ type: string; message: string; title: string; config: any; toast: FakeToast }> = [];
    const show = (type: string) => vi.fn((message: string, title: string, config: any) => {
        const toast: FakeToast = { toastId: nextId++, onHidden: new Subject(), onTap: new Subject(), onAction: new Subject() };
        shown.push({ type, message, title, config, toast });
        return toast;
    });
    return {
        shown,
        toasts: [] as any[],
        toastrConfig: {} as any,
        info: show('info'),
        warning: show('warning'),
        error: show('error'),
        success: show('success'),
        clear: vi.fn()
    };
}

describe('ServoyToastrService', () => {
    let service: ServoyToastrService;
    let toastr: ReturnType<typeof createFakeToastr>;

    beforeEach(() => {
        toastr = createFakeToastr();
        TestBed.configureTestingModule({
            providers: [
                ServoyToastrService,
                { provide: ToastrService, useValue: toastr },
                { provide: ServoyPublicService, useValue: {} }
            ]
        });
        service = TestBed.inject(ServoyToastrService);
    });

    it.each(['info', 'warning', 'error', 'success'] as const)('%s shows the toast through ngx-toastr', type => {
        service[type]('message', 'title', null as any, 'id1', null as any);
        expect(toastr[type]).toHaveBeenCalledWith('message', 'title', {});
        expect(toastr.shown[0].type).toBe(type);
        expect(service.toastrsIDs).toEqual([[1, 'id1']]);
        expect(toastr.toasts.length).toBe(1);
    });

    it('generates toastr ids when none is given', () => {
        service.info('a', '', null as any, '', null as any);
        service.info('b', '', null as any, '', null as any);
        expect(service.toastrsIDs.map(t => t[1])).toEqual(['toastr_1', 'toastr_2']);
    });

    it('ignores a toast that ngx-toastr did not show (e.g. a prevented duplicate)', () => {
        toastr.info.mockReturnValueOnce(null as any);
        service.info('dup', '', null as any, 'id', vi.fn());
        expect(service.toastrsIDs).toEqual([]);
        expect(toastr.toasts).toEqual([]);
    });

    it('forgets a toast once it is hidden', () => {
        service.info('a', '', null as any, 'a', null as any);
        service.info('b', '', null as any, 'b', null as any);
        toastr.shown[0].toast.onHidden.next();
        expect(service.toastrsIDs).toEqual([[2, 'b']]);
        expect(toastr.toasts.map(t => t.toastId)).toEqual([2]);
    });

    it('calls onClick on a tap and on an action, and clears the toast after an action', () => {
        const onClick = vi.fn();
        service.success('saved', 'ok', null as any, 'save1', onClick);
        const { toast } = toastr.shown[0];

        toast.onTap.next();
        expect(onClick).toHaveBeenLastCalledWith('save1');

        toast.onAction.next('action');
        expect(onClick).toHaveBeenLastCalledWith('save1', 'action');
        expect(toastr.clear).toHaveBeenCalledWith(toast.toastId);
    });

    it('converts the Servoy options to the ngx-toastr config', () => {
        service.info('m', 't', {
            showEasing: 'ease-in', showDuration: 300, hideDuration: 200, timeOut: 5000, positionClass: 'toast-top-left'
        } as any, 'x', null as any);
        expect(toastr.shown[0].config).toEqual({
            easing: 'ease-in', easeTime: 300, hideEaseTime: 200, timeOut: 5000, positionClass: 'toast-top-left', enableHtml: true
        });
    });

    it('uses the ServoyToast component for an action button', () => {
        service.info('m', 't', { actionButton: true, actionButtonText: 'Undo' } as any, 'x', null as any);
        expect(toastr.shown[0].config).toMatchObject({
            toastComponent: ServoyToast, toastClass: 'svy-action-toastr ngx-toastr', actionButtonText: 'Undo'
        });
        service.info('m', 't', { actionButton: false } as any, 'y', null as any);
        expect(toastr.shown[1].config.toastComponent).toBeUndefined();
    });

    it('keeps an explicit enableHtml', () => {
        service.info('m', 't', { enableHtml: false } as any, 'x', null as any);
        expect(toastr.shown[0].config.enableHtml).toBe(false);
    });

    it('clear removes every toast, clearToastr only the given one', () => {
        service.info('a', '', null as any, 'a', null as any);
        service.info('b', '', null as any, 'b', null as any);

        service.clearToastr('b');
        expect(toastr.clear).toHaveBeenCalledWith(2);
        service.clearToastr('unknown');
        expect(toastr.clear).toHaveBeenCalledTimes(1);

        service.clear();
        expect(toastr.clear).toHaveBeenLastCalledWith();
        expect(service.toastrsIDs).toEqual([]);
    });

    it('setGlobalOptions updates the global ngx-toastr config', () => {
        service.setGlobalOptions({ timeOut: 1000, showDuration: 50 } as any);
        expect(toastr.toastrConfig).toEqual({ timeOut: 1000, easeTime: 50, enableHtml: true });
        service.setGlobalOptions(null as any);
        expect(toastr.toastrConfig).toEqual({ timeOut: 1000, easeTime: 50, enableHtml: true });
    });

    it('createToastrOptions returns an empty options object', () => {
        expect(service.createToastrOptions()).toEqual({});
    });
});
