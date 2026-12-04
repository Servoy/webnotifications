import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { provideZonelessChangeDetection } from '@angular/core';
import { DefaultGlobalConfig, ToastPackage, ToastRef, ToastrService } from '@servoy/ngx-toastr';
import { ServoyPublicService } from '@servoy/public';

import { ServoyToast } from './servoytoastr';
import { WebNotificationsModule } from './webnotifications.module';
import { WebNotificationsService } from './webnotifications';
import { ServoyToastrService } from './toastr';

// ---------------------------------------------------------------------------
// ServoyToast is the toast component used when a toastr has an action button.
// It is rendered here with a real ToastPackage, the way ngx-toastr creates it.
// ---------------------------------------------------------------------------

function render(config: Record<string, unknown>, title = 'Title', message = 'Message') {
    // a real ToastRef only needs an overlay to close; the toast never closes in these tests
    const toastRef = new ToastRef<unknown>({ detach: vi.fn() } as any);
    const pkg = new ToastPackage(1, { ...DefaultGlobalConfig, ...config } as any, message, title, 'toast-info', toastRef);
    TestBed.configureTestingModule({
        imports: [ServoyToast],
        providers: [
            { provide: ToastPackage, useValue: pkg },
            { provide: ToastrService, useValue: { toastrConfig: DefaultGlobalConfig, remove: vi.fn() } },
            provideZonelessChangeDetection()
        ]
    });
    const fixture: ComponentFixture<ServoyToast> = TestBed.createComponent(ServoyToast);
    fixture.detectChanges();
    return { fixture, pkg, el: fixture.nativeElement as HTMLElement };
}

describe('ServoyToast', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
    });

    it('renders title, html message and the default action button', () => {
        const { el } = render({ enableHtml: true }, 'Hello', '<b>bold</b>');
        expect(el.querySelector('[aria-label="Hello"]')!.textContent).toContain('Hello');
        expect(el.querySelector('[role="alert"] b')!.textContent).toBe('bold');
        expect(el.querySelector('.toast-action-button')!.innerHTML).toContain('Click Me!');
    });

    it('renders a plain text message and a custom action button text', () => {
        const { el } = render({ enableHtml: false, actionButtonText: '<i>Undo</i>' }, '', '<b>raw</b>');
        expect(el.querySelector('[role="alert"]')!.textContent!.trim()).toBe('<b>raw</b>');
        expect(el.querySelector('.toast-action-button i')!.textContent).toBe('Undo');
        expect(el.querySelector('[aria-label]:not([role])')).toBeNull();
    });

    it('shows the close button and the progress bar when configured', () => {
        const { el } = render({ closeButton: true, progressBar: true });
        expect(el.querySelector('.toast-close-button')).not.toBeNull();
        expect(el.querySelector('.toast-progress')).not.toBeNull();
    });

    it('clicking the action button triggers the action without tapping the toast', () => {
        const { el, pkg } = render({});
        const action = vi.fn();
        const tap = vi.fn();
        pkg.onAction().subscribe(action);
        pkg.onTap().subscribe(tap);

        (el.querySelector('.toast-action-button') as HTMLElement).click();
        expect(action).toHaveBeenCalledWith('action');
        expect(tap).not.toHaveBeenCalled();
    });
});

describe('WebNotificationsModule', () => {
    it('provides the notification and toastr services', () => {
        // ServoyPublicService comes from the Servoy runtime, it is not part of this module
        TestBed.configureTestingModule({ imports: [WebNotificationsModule], providers: [{ provide: ServoyPublicService, useValue: {} }] });
        expect(TestBed.inject(WebNotificationsService)).toBeInstanceOf(WebNotificationsService);
        expect(TestBed.inject(ServoyToastrService)).toBeInstanceOf(ServoyToastrService);
        TestBed.resetTestingModule();
    });
});
