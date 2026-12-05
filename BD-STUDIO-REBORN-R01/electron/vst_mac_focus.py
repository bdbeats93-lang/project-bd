"""macOS plugin editor focus and per-process window diagnostics."""
import ctypes as C
import sys

def focus_native_editor(on_visible=None, *, foreground=True, title_override=None):
    if sys.platform != "darwin":
        return lambda: None
    ptr=C.c_void_p
    # The window is created by Pedalboard/JUCE on this same Cocoa main thread.
    C.CDLL("/System/Library/Frameworks/AppKit.framework/AppKit")
    obj=C.CDLL("/usr/lib/libobjc.A.dylib")
    cf=C.CDLL("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")
    obj.objc_getClass.argtypes=[C.c_char_p]
    obj.objc_getClass.restype=ptr
    obj.sel_registerName.argtypes=[C.c_char_p]
    obj.sel_registerName.restype=ptr
    msg=C.cast(obj.objc_msgSend,ptr).value
    get=C.CFUNCTYPE(ptr,ptr,ptr)(msg)
    count=C.CFUNCTYPE(C.c_ulong,ptr,ptr)(msg)
    index=C.CFUNCTYPE(ptr,ptr,ptr,C.c_ulong)(msg)
    is_true=C.CFUNCTYPE(C.c_bool,ptr,ptr)(msg)
    set_flag=C.CFUNCTYPE(None,ptr,ptr,C.c_bool)(msg)
    set_int=C.CFUNCTYPE(C.c_bool,ptr,ptr,C.c_long)(msg)
    set_ptr=C.CFUNCTYPE(None,ptr,ptr,ptr)(msg)
    get_str=C.CFUNCTYPE(C.c_char_p,ptr,ptr)(msg)
    sel=obj.sel_registerName
    timer_ptr=ptr()
    attempts=0
    observed=False
    def invalidate():
        if timer_ptr.value:
            cf.CFRunLoopTimerInvalidate(timer_ptr)
    @C.CFUNCTYPE(None,ptr,ptr)
    def tick(timer,_):
        nonlocal attempts, observed
        attempts+=1
        if attempts>=30:
            invalidate()
            return
        nsapp=get(obj.objc_getClass(b"NSApplication"),sel(b"sharedApplication"))
        if not nsapp: return
        windows=get(nsapp,sel(b"windows"))
        for i in range(count(windows,sel(b"count")) if windows else 0):
            w=index(windows,sel(b"objectAtIndex:"),i)
            if not w or not is_true(w,sel(b"isVisible")): continue
            title=get(w,sel(b"title"))
            title=get_str(title,sel(b"UTF8String")) if title else b""
            if not title: continue
            # This process is dedicated to exactly one user-approved editor.
            if title_override:
                label=C.CFUNCTYPE(ptr,ptr,ptr,C.c_char_p)(msg)(obj.objc_getClass(b"NSString"),sel(b"stringWithUTF8String:"),title_override.encode("utf-8"))
                if label:
                    set_ptr(w,sel(b"setTitle:"),label)
                    title=title_override.encode("utf-8")
            if foreground:
                set_int(nsapp,sel(b"setActivationPolicy:"),0)
                set_flag(nsapp,sel(b"activateIgnoringOtherApps:"),True)
                set_ptr(w,sel(b"makeKeyAndOrderFront:"),None)
            if not observed and on_visible:
                on_visible(title.decode("utf-8","replace"))
            observed=True
            invalidate()
            return
    cf.CFAbsoluteTimeGetCurrent.restype=C.c_double
    cf.CFRunLoopGetMain.restype=ptr
    cf.CFRunLoopTimerCreate.argtypes=[ptr,C.c_double,C.c_double,C.c_ulong,C.c_long,type(tick),ptr]
    cf.CFRunLoopTimerCreate.restype=ptr
    cf.CFRunLoopAddTimer.argtypes=[ptr,ptr,ptr]
    cf.CFRunLoopTimerInvalidate.argtypes=[ptr]
    cf.CFRelease.argtypes=[ptr]
    default=C.c_void_p.in_dll(cf,"kCFRunLoopCommonModes")
    timer_ptr.value=cf.CFRunLoopTimerCreate(None,cf.CFAbsoluteTimeGetCurrent()+.15,.2,0,0,tick,None)
    if not timer_ptr.value:
        return lambda: None
    cf.CFRunLoopAddTimer(cf.CFRunLoopGetMain(),timer_ptr,default)
    def stop():
        _keep_callback_alive=tick
        if timer_ptr.value:
            invalidate()
            cf.CFRelease(timer_ptr)
            timer_ptr.value=None
    return stop

